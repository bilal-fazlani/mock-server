import { McpServer, type CallToolResult } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { BUILD_INFO } from '../../../lib/build-info'
import { ControlApiError } from '../../../lib/control-api/errors'
import { DEFAULT_WAIT_MS } from '../../../lib/logs/long-poll'
import { VALIDATION_FILTERS, type LogEntry, type LogPayload } from '../../../lib/logs/store'
import { catalogView, scenarioView } from '../control-api/catalog'
import { clearGlobalMock, listGlobalMocks, setGlobalMock } from '../control-api/global-mocks'
import { checkHealth } from '../control-api/health'
import { getLog, queryLogs } from '../control-api/logs'
import { deleteProfile, getProfile, putProfile, resetProfile } from '../control-api/profiles'

export const MCP_MAX_WAIT_MS = 30_000
export const DEFAULT_SEARCH_LIMIT = 20
export const DEFAULT_MAX_BODY_CHARS = 4000

const INSTRUCTIONS = `Drives a running mock server: the catalog of mocked systems, which scenario each endpoint serves, and the log of requests it handled.

How a request picks its scenario: if the endpoint is profiled, the caller's profile ID is read from the request by the endpoint's profileIdSelector (see list_catalog) and that profile's selection wins; a global endpoint uses its global mock; otherwise the endpoint's default applies.

To see why a request got the response it did, find it with search_logs and read it with get_log: trace.scenario and trace.scenarioSource name the scenario and where the choice came from.`

const looseObject = z.looseObject({})

const TOOL_NAMES = [
  'clear_global_mock',
  'delete_profile',
  'get_log',
  'get_profile',
  'health',
  'list_catalog',
  'list_global_mocks',
  'preview_scenario',
  'put_profile',
  'reset_profile',
  'search_logs',
  'set_global_mock',
] as const

export type ToolName = (typeof TOOL_NAMES)[number]

export function createMockServerMcp(): McpServer {
  const server = new McpServer(
    { name: 'mock-server', title: 'Mock Server', version: BUILD_INFO.version },
    {
      instructions: INSTRUCTIONS,
      cacheHints: {
        'tools/list': { ttlMs: 3_600_000, cacheScope: 'public' },
        'server/discover': { ttlMs: 3_600_000, cacheScope: 'public' },
      },
    },
  )

  // Registered in alphabetical order so tools/list is deterministic.
  const register: Record<ToolName, () => void> = {
    clear_global_mock: () =>
      server.registerTool(
        'clear_global_mock',
        {
          title: 'Clear a global mock',
          description:
            "Remove the global scenario set on a global endpoint, so it falls back to its default scenario for every caller. Clearing an endpoint that has no global mock succeeds and changes nothing.",
          inputSchema: z.object({
            system: z.string().describe('System slug, from list_catalog.'),
            endpoint: z.string().describe('Endpoint slug, from list_catalog.'),
          }),
          outputSchema: z.object({ system: z.string(), endpoint: z.string(), cleared: z.literal(true) }),
          annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
        },
        ({ system, endpoint }) =>
          run(async () => {
            await clearGlobalMock(system, endpoint)
            return { system, endpoint, cleared: true as const }
          }),
      ),

    delete_profile: () =>
      server.registerTool(
        'delete_profile',
        {
          title: 'Delete a profile',
          description:
            "Delete a profile with its scenario selections, sequence progress and captured keys. Requests for that profile ID then get each endpoint's default scenario. Deleting a profile that does not exist succeeds.",
          inputSchema: z.object({ profileId: z.string().min(1) }),
          outputSchema: z.object({ profileId: z.string(), deleted: z.literal(true) }),
          annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
        },
        ({ profileId }) =>
          run(async () => {
            await deleteProfile(profileId)
            return { profileId, deleted: true as const }
          }),
      ),

    get_log: () =>
      server.registerTool(
        'get_log',
        {
          title: 'Read a request log entry',
          description:
            'Read one request log entry in full: request and response headers and bodies, and the trace of how the response was chosen (profile resolution, scenario and its source, sequence step, schema validation, upstream call). A logId comes from search_logs or from the x-mock-log-id header of a mocked response. Bodies longer than maxBodyChars are cut; raise it to see more.',
          inputSchema: z.object({
            logId: z.string().min(1),
            maxBodyChars: z
              .number()
              .int()
              .min(100)
              .optional()
              .describe(`Longest body to return, per side, in characters of JSON text. Default ${DEFAULT_MAX_BODY_CHARS}.`),
          }),
          outputSchema: z.object({ entry: looseObject }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        ({ logId, maxBodyChars }) =>
          run(async () => ({ entry: clipEntry(await getLog(logId), maxBodyChars ?? DEFAULT_MAX_BODY_CHARS) })),
      ),

    get_profile: () =>
      server.registerTool(
        'get_profile',
        {
          title: 'Read a profile',
          description:
            "Read a profile: its display name, the scenario (or ordered sequence of scenarios) it selects per endpoint, and its expiry. Read it before put_profile when changing only some endpoints, since put_profile replaces the whole selection map.",
          inputSchema: z.object({ profileId: z.string().min(1) }),
          outputSchema: z.object({ profile: looseObject }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        ({ profileId }) => run(async () => ({ profile: await getProfile(profileId) })),
      ),

    health: () =>
      server.registerTool(
        'health',
        {
          title: 'Check server health',
          description:
            'Report whether the mock server is usable: its configuration loaded and MongoDB answers. Includes the server version and git SHA.',
          inputSchema: z.object({}),
          outputSchema: z.object({
            status: z.enum(['ok', 'error']),
            mongo: z.enum(['up', 'down', 'unchecked']),
            error: z.string().optional(),
            version: z.string(),
            sha: z.string(),
          }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        () => run(checkHealth),
      ),

    list_catalog: () =>
      server.registerTool(
        'list_catalog',
        {
          title: 'List the catalog',
          description:
            "List the mocked systems and their endpoints: method and path, mockType (profiled endpoints pick a scenario per caller's profile; global endpoints use one global mock for everyone), the profileIdSelector that reads a caller's profile ID from a request, and the declared scenarios (slug → display name). Filter by system or endpoint slug to keep the result small.",
          inputSchema: z.object({
            system: z.string().optional().describe('Only this system slug.'),
            endpoint: z.string().optional().describe('Only endpoints with this slug.'),
          }),
          outputSchema: z.object({ systems: z.array(looseObject) }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        ({ system, endpoint }) => run(async () => catalogView({ system, endpoint })),
      ),

    list_global_mocks: () =>
      server.registerTool(
        'list_global_mocks',
        {
          title: 'List global mocks',
          description:
            'List the global endpoints that currently have a global scenario set, and which scenario each serves. Global endpoints not listed serve their default scenario.',
          inputSchema: z.object({}),
          outputSchema: z.object({ scenarios: z.array(looseObject) }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        () => run(async () => ({ scenarios: await listGlobalMocks() })),
      ),

    preview_scenario: () =>
      server.registerTool(
        'preview_scenario',
        {
          title: 'Preview a scenario',
          description:
            "Show what a declared scenario serves: the fixture (status, headers, body), the resolver's source code, or the upstream URL for a passthrough. The implicit `real` scenario has nothing to preview.",
          inputSchema: z.object({
            system: z.string(),
            endpoint: z.string(),
            scenario: z.string().describe('Scenario slug, from list_catalog.'),
          }),
          outputSchema: z.object({ view: looseObject }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        ({ system, endpoint, scenario }) =>
          run(async () => {
            const view: Record<string, unknown> = { ...(await scenarioView(system, endpoint, scenario)) }
            delete view.html
            return { view }
          }),
      ),

    put_profile: () =>
      server.registerTool(
        'put_profile',
        {
          title: 'Create or replace a profile',
          description:
            "Create or replace a profile; any endpoint left out of endpointScenarios loses its selection and serves its default. To change one endpoint, read the profile with get_profile and send the whole map back. A selection is a scenario slug, or an array of slugs served one per call that sticks on the last. Profiles apply to profiled endpoints only; use set_global_mock for global ones.",
          inputSchema: z.object({
            profileId: z.string().min(1),
            displayName: z.string().optional().describe('Friendly label. Omit to keep the stored one.'),
            endpointScenarios: z
              .record(z.string(), z.union([z.string(), z.array(z.string()).min(1)]))
              .optional()
              .describe('Endpoint slug → scenario slug, or an ordered array of scenario slugs. Replaces the stored map.'),
            ttl: z
              .union([z.string(), z.literal(false)])
              .optional()
              .describe('How long the profile lives unused: "30m", "24h", "7d" (1m–365d), or false for no expiry. Omit to keep the current rule.'),
          }),
          outputSchema: z.object({ profile: looseObject }),
          annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
        },
        ({ profileId, ...body }) => run(async () => ({ profile: await putProfile(profileId, body) })),
      ),

    reset_profile: () =>
      server.registerTool(
        'reset_profile',
        {
          title: 'Reset sequence progress',
          description:
            "Restart a profile's scenario sequences from their first step and clear its dynamic-mock history, for one endpoint or all of them. Selections are kept.",
          inputSchema: z.object({
            profileId: z.string().min(1),
            endpoint: z.string().optional().describe('Reset only this endpoint. Omit to reset the whole profile.'),
          }),
          outputSchema: z.object({ profileId: z.string(), endpoint: z.string().optional(), reset: z.literal(true) }),
          annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
        },
        ({ profileId, endpoint }) =>
          run(async () => {
            await resetProfile(profileId, endpoint || undefined)
            return { profileId, ...(endpoint && { endpoint }), reset: true as const }
          }),
      ),

    search_logs: () =>
      server.registerTool(
        'search_logs',
        {
          title: 'Search request logs',
          description: `List request log summaries, newest first: endpoint, profile, status, outcome, scenario and timing, without bodies (read one with get_log). Set minCount to wait until that many entries match the filters, up to waitMs (max ${MCP_MAX_WAIT_MS} ms): use it to wait for a request your test just made, and check \`matched\` in the result.`,
          inputSchema: z.object({
            profile: z.string().optional().describe('Only entries for this profile ID.'),
            endpoint: z.string().optional().describe('Only entries for this endpoint slug.'),
            errorsOnly: z.boolean().optional().describe('Only entries whose outcome is an error.'),
            validation: z
              .enum(VALIDATION_FILTERS)
              .optional()
              .describe('Only entries whose schema check landed in this state; `issues` is failed or drift.'),
            logId: z.string().optional().describe('Case-insensitive prefix of a log ID.'),
            traceId: z.string().optional().describe('Exact distributed-trace ID.'),
            since: z.string().optional().describe('Only entries newer than this log ID.'),
            before: z.string().optional().describe('Only entries older than this log ID (the next page).'),
            limit: z.number().int().min(1).max(200).optional().describe(`Page size. Default ${DEFAULT_SEARCH_LIMIT}.`),
            minCount: z.number().int().min(1).optional().describe('Wait until at least this many entries match.'),
            waitMs: z
              .number()
              .int()
              .min(0)
              .max(MCP_MAX_WAIT_MS)
              .optional()
              .describe(`How long to wait for minCount, in ms. Default ${DEFAULT_WAIT_MS}.`),
          }),
          outputSchema: z.object({ entries: z.array(looseObject), matched: z.boolean().optional() }),
          annotations: { readOnlyHint: true, openWorldHint: false },
        },
        (args, ctx) =>
          run(() =>
            queryLogs({
              options: {
                profileId: args.profile || undefined,
                endpoint: args.endpoint || undefined,
                errorsOnly: args.errorsOnly ?? false,
                validation: args.validation,
                logIdQuery: args.logId || undefined,
                traceId: args.traceId || undefined,
                sinceId: args.since || undefined,
                beforeId: args.before || undefined,
                limit: args.limit ?? DEFAULT_SEARCH_LIMIT,
              },
              wait:
                args.minCount === undefined && args.waitMs === undefined
                  ? undefined
                  : {
                      minCount: args.minCount ?? 1,
                      waitMs: Math.min(args.waitMs ?? DEFAULT_WAIT_MS, MCP_MAX_WAIT_MS),
                    },
              signal: ctx.mcpReq.signal,
            }),
          ),
      ),

    set_global_mock: () =>
      server.registerTool(
        'set_global_mock',
        {
          title: 'Set a global mock',
          description:
            'Make a global endpoint serve the given scenario to every caller, until changed or cleared. Only endpoints whose mockType is `global` accept one; for profiled endpoints use put_profile.',
          inputSchema: z.object({
            system: z.string().describe('System slug, from list_catalog.'),
            endpoint: z.string().describe('Endpoint slug, from list_catalog.'),
            scenario: z.string().describe('A scenario slug the endpoint declares, or `real` to pass through to the upstream.'),
          }),
          outputSchema: z.object({ system: z.string(), endpoint: z.string(), scenario: z.string() }),
          annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        },
        ({ system, endpoint, scenario }) => run(() => setGlobalMock(system, endpoint, scenario)),
      ),
  }

  for (const name of TOOL_NAMES) register[name]()
  return server
}

async function run(operation: () => Promise<object | null>): Promise<CallToolResult> {
  try {
    const structuredContent = toJson(await operation())
    return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent }
  } catch (err) {
    if (err instanceof ControlApiError) {
      return { isError: true, content: [{ type: 'text', text: `${err.code}: ${err.message}` }] }
    }
    throw err
  }
}

function toJson(value: object | null): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>
}

function clipEntry(entry: LogEntry, maxChars: number): LogEntry {
  return {
    ...entry,
    ...(entry.request && { request: clipPayload(entry.request, maxChars) }),
    ...(entry.response && { response: clipPayload(entry.response, maxChars) }),
  }
}

function clipPayload<P extends LogPayload>(payload: P, maxChars: number): P {
  if (payload.body === null || payload.body === undefined) return payload
  const text = typeof payload.body === 'string' ? payload.body : JSON.stringify(payload.body)
  if (text.length <= maxChars) return payload
  return { ...payload, body: text.slice(0, maxChars), clippedFromChars: text.length }
}
