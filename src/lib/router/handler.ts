import type { ConsoleLogLevel, LogFormat } from '../config'
import { writeConsoleLog } from '../logs/console'
import { createRedactor, replaceInStrings, type Redactor } from '../logs/redact'
import { newLogId, type LogEntry, type LogPayload, type LogTraceData } from '../logs/store'
import { extractTraceId, type TraceContext } from '../logs/trace-context'
import { SYSTEM_TOKEN_HEADER } from '../system-ports'
import { IncomingRequest, routeRequest, RouterDeps, type RouteTrace } from './route-request'

export interface MockHandlerDeps extends RouterDeps {
  /** Fire-and-forget log sink; a failed write never affects the response. */
  writeLog?: (entry: LogEntry) => Promise<void>
  consoleLogLevel?: ConsoleLogLevel
  logFormat?: LogFormat
  /** REQUEST_LOG_REDACT_FIELDS: names redacted in addition to the built-in rule. */
  logRedactFields?: readonly string[]
}

const MAX_LOGGED_BODY_BYTES = 16 * 1024

export function createMockHandler(deps: MockHandlerDeps) {
  const redact = createRedactor(deps.logRedactFields)
  return async function handle(request: Request, pathSegments: string[]): Promise<Response> {
    const url = new URL(request.url)
    const raw = Buffer.from(await request.arrayBuffer())
    const incoming: IncomingRequest = {
      method: request.method,
      path: '/' + pathSegments.join('/'),
      search: url.search,
      headers: withoutSystemToken(Object.fromEntries(request.headers)),
      rawBody: raw.length > 0 ? raw : null,
    }
    const logId = newLogId()
    const ts = new Date()
    const startedAt = Date.now()
    const trace: RouteTrace = {}
    const result = await routeRequest(incoming, { ...deps, trace })
    const durationMs = Date.now() - startedAt
    const shouldLog = shouldWriteRequestLog(incoming.path)
    const headers = shouldLog ? { ...result.headers, 'x-mock-log-id': logId } : result.headers
    // Read at the edge, not threaded through RouteTrace: the caller's trace ID
    // is known before routing starts and is not a routing decision.
    const traceContext = shouldLog ? extractTraceId(incoming.headers) : undefined

    if (shouldLog) {
      writeRequestConsoleLog({
        level: deps.consoleLogLevel ?? 'info',
        format: deps.logFormat,
        logId,
        traceContext,
        ts,
        incoming,
        status: result.status,
        durationMs,
        trace,
        redact,
      })
    }

    if (deps.writeLog && shouldLog) {
      const entry = buildLogEntry({
        logId,
        traceId: traceContext?.traceId,
        ts,
        durationMs,
        incoming,
        status: result.status,
        responseHeaders: headers,
        responseBytes: result.bodyBytes,
        trace,
        redact,
      })
      void deps.writeLog(entry).catch((err) => {
        writeConsoleLog(
          'warn',
          `[mock-log] failed to write log entry: ${err instanceof Error ? err.message : String(err)}`,
          {
            level: deps.consoleLogLevel ?? 'info',
            format: deps.logFormat,
            fields: { 'mock.logId': logId },
          },
        )
      })
    }

    return new Response(new Uint8Array(result.bodyBytes), {
      status: result.status,
      headers,
    })
  }
}

function withoutSystemToken(headers: Record<string, string>): Record<string, string> {
  delete headers[SYSTEM_TOKEN_HEADER]
  return headers
}

function shouldWriteRequestLog(path: string): boolean {
  return !path.startsWith('/_next/')
}

interface RequestConsoleLog {
  level: ConsoleLogLevel
  format: LogFormat | undefined
  logId: string
  traceContext: TraceContext | undefined
  ts: Date
  incoming: IncomingRequest
  status: number
  durationMs: number
  trace: RouteTrace
  redact: Redactor
}

function writeRequestConsoleLog(input: RequestConsoleLog): void {
  writeConsoleLog(requestConsoleSeverity(input.trace), formatRequestConsoleLine(input), {
    level: input.level,
    format: input.format,
    ts: input.ts,
    fields: requestConsoleFields(input),
  })
}

/**
 * The console line's structured form: ECS names for anything a log aggregator
 * already understands, and a `mock.*` namespace for everything domain-specific
 * so it cannot collide with other services sharing an index. Two names are
 * deliberate: the HTTP status is never a top-level `status` (Datadog's remapper
 * reads that as the log severity), and `event.duration` is in nanoseconds
 * because that is the unit ECS defines for it — every `mock.*` duration carries
 * its unit in the name instead.
 *
 * Metadata only — bodies and headers stay in Mongo. The query string is the
 * one piece of the request written here, so it goes through the same redactor
 * as the stored entry.
 */
function requestConsoleFields(input: RequestConsoleLog): Record<string, unknown> {
  const { incoming, status, durationMs, trace } = input
  const search = input.redact.query(incoming.search)
  return {
    'http.request.method': incoming.method,
    'url.path': incoming.path,
    // ECS stores url.query without the leading "?"; omitted when there is none.
    'url.query': search ? search.slice(1) : undefined,
    'http.response.status_code': status,
    'event.duration': durationMs * 1_000_000,
    // The caller's trace ID under the ECS name both Kibana and Datadog already
    // recognise, so a mock-server line joins the rest of the distributed trace
    // with no aggregator configuration. Omitted when the request carried none.
    'trace.id': input.traceContext?.traceId,
    'mock.logId': input.logId,
    'mock.traceSampled': input.traceContext?.sampled,
    'mock.system': trace.system,
    'mock.endpoint': trace.endpoint,
    'mock.profileId': trace.profileId,
    'mock.scenario': trace.scenario,
    'mock.scenarioSource': trace.scenarioSource,
    // The selector expression that produced mock.profileId, not the value it
    // produced — that is already mock.profileId. Carried on every profiled
    // request so an `unmocked_policy` line says which part of the request the
    // unmatched ID was read from, which is what turns "no profile matched" from
    // a fact into something actionable.
    'mock.profileSelector': trace.profileResolution?.selector,
    'mock.outcome': trace.outcome,
    'mock.delayMs': trace.delayMs,
    'mock.validation.request': trace.validation?.request,
    'mock.validation.response': trace.validation?.response,
    'mock.error.code': trace.error?.code,
    'mock.upstream.status': trace.upstream?.status,
    'mock.upstream.durationMs': trace.upstream?.durationMs,
  }
}

function requestConsoleSeverity(trace: RouteTrace): ConsoleLogLevel {
  if (trace.error?.code === 'no_match') return 'warn'
  if (trace.outcome === 'error') return 'error'
  if (trace.scenarioSource === 'unmocked_policy') return 'warn'
  if (trace.scenarioSource === 'unmatched_policy') return 'warn'
  if (trace.validation?.request === 'drift_warning') return 'warn'
  if (trace.validation?.response === 'drift_warning') return 'warn'
  return 'info'
}

function formatRequestConsoleLine(input: {
  incoming: IncomingRequest
  status: number
  durationMs: number
  trace: RouteTrace
  redact: Redactor
}): string {
  const { incoming, status, durationMs, trace } = input
  const details: string[] = []
  if (trace.system && trace.endpoint) details.push(`${trace.system}/${trace.endpoint}`)
  else if (trace.system) details.push(trace.system)
  if (trace.profileId) details.push(`profile=${trace.profileId}`)
  if (trace.scenario) details.push(`scenario=${trace.scenario}`)
  if (trace.scenarioSource === 'unmatched_policy') details.push('source=unmatched_policy')
  if (trace.scenarioSource === 'unmocked_policy') {
    details.push('source=unmocked_policy')
    // Only on this branch: elsewhere the selector is noise on a line that is
    // already long, but here it is the difference between "some ID had no
    // profile" and knowing where to look for the one that was sent.
    if (trace.profileResolution) details.push(`selector=${trace.profileResolution.selector}`)
  }
  if (trace.outcome) details.push(`outcome=${trace.outcome}`)
  if (trace.delayMs !== undefined) details.push(`delay=${trace.delayMs}ms`)
  if (trace.error) details.push(`error=${trace.error.code}`)
  if (trace.validation?.request === 'drift_warning') {
    details.push('validation=request:drift_warning')
  }
  if (trace.validation?.response === 'drift_warning') {
    details.push('validation=response:drift_warning')
  }
  const suffix = details.length > 0 ? ` ${details.join(' ')}` : ''
  return `[mock] ${incoming.method} ${incoming.path}${input.redact.query(incoming.search)} -> ${status} ${durationMs}ms${suffix}`
}

function buildLogEntry(input: {
  logId: string
  traceId: string | undefined
  ts: Date
  durationMs: number
  incoming: IncomingRequest
  status: number
  responseHeaders: Record<string, string>
  responseBytes: Buffer
  trace: RouteTrace
  redact: Redactor
}): LogEntry {
  const { redact, incoming } = input
  const { system, endpoint, profileId, outcome, error, ...traceData } = input.trace
  const search = redact.query(incoming.search)
  // A passthrough quotes the request URL in its upstream URL, its failure
  // message and the 502 body built from that message, with no field name to
  // mark the secret; swap the raw query string for the redacted one there.
  const scrub = <T>(value: T): T =>
    search === incoming.search ? value : (replaceInStrings(value, incoming.search, search) as T)
  const trace: LogTraceData = {
    ...traceData,
    ...(traceData.placeholders && { placeholders: redact.placeholders(traceData.placeholders) }),
    ...(traceData.upstream && { upstream: scrub(traceData.upstream) }),
  }
  const response = loggedPayload(
    redact,
    redact.headers(input.responseHeaders),
    input.responseBytes,
    headerValue(input.responseHeaders, 'content-type'),
  )
  return {
    logId: input.logId,
    ...(input.traceId !== undefined && { traceId: input.traceId }),
    ts: input.ts,
    durationMs: input.durationMs,
    kind: 'request',
    ...(profileId !== undefined && { profileId }),
    ...(system !== undefined && { system }),
    ...(endpoint !== undefined && { endpoint }),
    method: incoming.method,
    path: incoming.path,
    query: search,
    request: loggedPayload(
      redact,
      redact.headers(incoming.headers),
      incoming.rawBody,
      headerValue(incoming.headers, 'content-type'),
    ),
    response: { status: input.status, ...response, body: scrub(response.body) },
    ...(outcome !== undefined && { outcome }),
    ...(error !== undefined && { error: scrub(error) }),
    trace,
  }
}

function headerValue(headers: Record<string, string>, name: string): string | undefined {
  return Object.entries(headers).find(([key]) => key.toLowerCase() === name)?.[1]
}

/**
 * The stored form of one side's body. JSON is parsed and redacted *before*
 * the size cap, so an oversized body is cut from its redacted text and never
 * from the raw one; a form body is redacted like a query string. Any other
 * text cannot be read for field names and is stored as sent.
 */
function loggedPayload(
  redact: Redactor,
  headers: Record<string, string>,
  raw: Buffer | null,
  contentType: string | undefined,
): LogPayload {
  if (!raw || raw.length === 0) return { headers, body: null, truncated: false }
  const text = raw.toString('utf8')
  const oversized = raw.length > MAX_LOGGED_BODY_BYTES
  let body: unknown
  try {
    const parsed = redact.json(JSON.parse(text))
    if (!oversized) return { headers, body: parsed, truncated: false }
    body = JSON.stringify(parsed)
  } catch {
    body = isFormEncoded(contentType) ? redact.query(text) : text
  }
  const stored = body as string
  return oversized
    ? { headers, body: stored.slice(0, MAX_LOGGED_BODY_BYTES), truncated: true }
    : { headers, body: stored, truncated: false }
}

function isFormEncoded(contentType: string | undefined): boolean {
  return contentType?.toLowerCase().split(';')[0].trim() === 'application/x-www-form-urlencoded'
}
