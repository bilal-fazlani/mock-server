import { Faker, en } from '@faker-js/faker'
import { matchPath, parsePathTemplate, type PathTemplate } from '../catalog/path-template'
import { schemaKey, type SchemaIssue, type SchemaRegistry } from '../catalog/schema'
import {
  extractProfileIdValue,
  extractScalar,
  parseProfileIdSelector,
  parseSelector,
  RequestContext,
} from '../catalog/selector'
import type { Catalog, EndpointDef, SystemDef } from '../catalog/types'
import type { UnmatchedEndpoints, UnmockedUsers } from '../config'
import type { DynamicOwnerType } from '../dynamic/history-store'
import type { LogOutcome, LogTraceData, ValidationResult } from '../logs/store'
import { resolveClientIdentity } from '../client-identity'
import { DurationError, parseDelayMs } from '../mock-engine/duration'
import { FixtureError, type Fixture } from '../mock-engine/fixtures'
import {
  DEFAULT_DYNAMIC_TIMEOUT_MS,
  ResolverTimeoutError,
  type CompiledResolver,
  type ResolverInput,
} from '../mock-engine/resolver'
import { PlaceholderError, resolveTemplate } from '../mock-engine/template'
import {
  ProfileKeyMappingConflictError,
  type MockProfile,
  type ProfileKeyMapping,
  type ProfileKeyMappingCaptureInput,
  type ScenarioSelection,
} from '../profiles/store'
import { DEFAULT_SCENARIO, implicitScenario, isGlobalEndpoint, REAL_SCENARIO } from '../scenarios'
import type { PassthroughRequest, ProxiedResponse } from './passthrough'

export interface IncomingRequest {
  method: string
  path: string
  search: string
  headers: Record<string, string>
  rawBody: Buffer | null
}

export interface RouteResult {
  status: number
  headers: Record<string, string>
  bodyBytes: Buffer
}

/**
 * Mutable per-request decision trace. The caller passes an empty object via
 * RouterDeps.trace; each routing stage annotates it as it runs, so the
 * resulting log entry is the actual decision path, not a reconstruction.
 */
export interface RouteTrace extends LogTraceData {
  system?: string
  endpoint?: string
  profileId?: string
  outcome?: LogOutcome
  error?: { code: string; message: string }
}

export interface RouterDeps {
  catalog: Catalog
  /** The system whose port the request arrived on; only its endpoints match. */
  system: SystemDef
  schemas?: SchemaRegistry
  passthroughAsDefault: boolean
  unmockedUsers: UnmockedUsers
  unmatchedEndpoints?: UnmatchedEndpoints
  timeoutMs: number
  env: Record<string, string | undefined>
  getProfile: (profileId: string) => Promise<MockProfile | null>
  getGlobalMockScenario: (systemSlug: string, endpointSlug: string) => Promise<string | null>
  getProfileKeyMapping: (namespace: string, key: string) => Promise<ProfileKeyMapping | null>
  captureProfileKeyMapping: (
    input: ProfileKeyMappingCaptureInput,
    ownerless: boolean,
  ) => Promise<void>
  advanceScenarioProgress: (
    profileId: string,
    endpointSlug: string,
    steps: string[],
  ) => Promise<number>
  getCompiledResolver: (
    systemSlug: string,
    endpointSlug: string,
    slug: string,
  ) => CompiledResolver | null
  getDynamicHistory: (
    ownerType: DynamicOwnerType,
    ownerKey: string,
    endpointSlug: string,
    scenario: string,
  ) => Promise<string[]>
  appendDynamicHistory: (
    ownerType: DynamicOwnerType,
    ownerKey: string,
    endpointSlug: string,
    scenario: string,
    slug: string,
    /**
     * True when the owner has no document behind it — an unmocked profile ID
     * under UNMOCKED_USERS=DEFAULT_MOCK. Such windows get a TTL so arbitrary
     * caller-supplied IDs can't mint permanent keys.
     */
    ownerless: boolean,
  ) => Promise<void>
  dynamicResolverTimeoutMs?: number
  passthrough: (req: PassthroughRequest) => Promise<ProxiedResponse>
  loadFixture: (systemSlug: string, endpointSlug: string, scenario: string) => Fixture
  now?: () => Date
  /** Injected `{{uuid}}` generator, like `now`; defaults to `crypto.randomUUID`. */
  uuid?: () => string
  /** Injected sleep so tests never wait; defaults to a real setTimeout sleep. */
  sleep?: (ms: number) => Promise<void>
  trace?: RouteTrace
}

function jsonResult(status: number, body: unknown): RouteResult {
  return {
    status,
    headers: { 'content-type': 'application/json' },
    bodyBytes: Buffer.from(JSON.stringify(body)),
  }
}

// Safe to share across requests only because `faker`/`pick` re-seed it
// immediately before every draw and rendering is synchronous.
const SHARED_FAKER = new Faker({ locale: [en] })

function realSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function routeRequest(
  req: IncomingRequest,
  deps: RouterDeps,
): Promise<RouteResult> {
  const trace = deps.trace ?? {}
  const { system } = deps
  trace.system = system.slug
  const match = findEndpoint(system, req.method, req.path)
  if (!match) {
    if (deps.unmatchedEndpoints === 'REAL') return forwardUnmatched(system, req, deps, trace)
    traceError(trace, 'no_match', `no matching endpoint for ${req.method} ${req.path}`)
    return jsonResult(404, {
      error: 'no matching endpoint',
      system: system.slug,
      method: req.method,
      path: req.path,
    })
  }
  const { endpoint, pathParams } = match
  trace.endpoint = endpoint.slug
  const ctx: RequestContext = {
    body: null,
    pathParams,
    query: new URLSearchParams(req.search),
    headers: req.headers,
  }

  if (req.rawBody && req.rawBody.length > 0) {
    try {
      ctx.body = JSON.parse(req.rawBody.toString('utf8'))
    } catch {
      traceError(trace, 'invalid_json', 'invalid JSON request body')
      return jsonResult(400, { error: 'invalid JSON request body', endpoint: endpoint.slug })
    }
  }

  let profileId: string | null = null
  // Tracks whether the resolved profile actually exists: an unmocked caller's
  // history window has no owner to ever delete it, so it is stored with a TTL.
  let ownerless = false
  let scenario: string
  if (isGlobalEndpoint(endpoint)) {
    const globalPick = await deps.getGlobalMockScenario(system.slug, endpoint.slug)
    scenario = globalPick ?? implicitScenario(deps.passthroughAsDefault)
    trace.scenario = scenario
    trace.scenarioSource = globalPick === null ? 'implicit' : 'global'
  } else {
    const resolvedProfile = await resolveProfileId(endpoint, ctx, deps, trace)
    if (!resolvedProfile.ok) return resolvedProfile.result
    profileId = resolvedProfile.profileId
    trace.profileId = profileId

    const profile = await deps.getProfile(profileId)

    if (!profile) {
      ownerless = true
      switch (deps.unmockedUsers) {
        case 'ERROR':
          traceError(trace, 'profile_not_found', `profile "${profileId}" not found`)
          return jsonResult(404, { error: `profile "${profileId}" not found`, endpoint: endpoint.slug })
        case 'DEFAULT_MOCK':
          scenario = DEFAULT_SCENARIO
          trace.scenarioSource = 'unmocked_policy'
          break
        case 'REAL':
          scenario = REAL_SCENARIO
          trace.scenarioSource = 'unmocked_policy'
          break
      }
    } else {
      // Profiles store only deviations from the configured implicit scenario
      // (delta save); a missing entry means "follow the environment default".
      scenario = await resolveScenarioSelection(
        profile.endpointScenarios[endpoint.slug],
        endpoint,
        profileId,
        deps,
        trace,
      )
    }
    trace.scenario = scenario
  }

  if (endpoint.resolverScenarios.includes(scenario)) {
    const resolved = await runResolver(system, endpoint, scenario, profileId, ownerless, ctx, deps, trace)
    if (!resolved.ok) return resolved.result
    trace.resolver = { slug: scenario, returned: resolved.scenario }
    scenario = resolved.scenario
    trace.scenario = scenario
  }

  if (scenario === REAL_SCENARIO) {
    const captureError = profileId
      ? await captureProfileKeys(system, endpoint, profileId, ownerless, ctx, deps, trace)
      : null
    if (captureError) return captureError
    return proxy(system, endpoint, req, ctx, deps, trace)
  }

  const compiled = deps.schemas?.get(schemaKey(system.slug, endpoint.slug))
  if (compiled) {
    const issues = [
      ...compiled.validateRequestParams(ctx),
      ...compiled.validateRequestBody(ctx.body),
    ]
    if (issues.length > 0) {
      setValidation(trace, 'request', 'failed', issues)
      traceError(trace, 'request_schema_invalid', 'request does not match schema')
      return jsonResult(400, {
        error: 'request does not match schema',
        endpoint: endpoint.slug,
        details: issues,
      })
    }
    setValidation(trace, 'request', 'ok')
  }

  if (profileId) {
    const captureError = await captureProfileKeys(
      system,
      endpoint,
      profileId,
      ownerless,
      ctx,
      deps,
      trace,
    )
    if (captureError) return captureError
  }

  if (!(scenario in endpoint.scenarios)) {
    // Drift: a profile pinned a scenario the catalog no longer declares.
    // "default" is always declared (startup-validated), so this can only
    // happen for an explicit, non-default pin.
    traceError(
      trace,
      'scenario_undeclared',
      `scenario "${scenario}" is not declared for endpoint "${endpoint.slug}"`,
    )
    return jsonResult(500, {
      error: `scenario "${scenario}" is not declared for endpoint "${endpoint.slug}"`,
      endpoint: endpoint.slug,
      scenario,
    })
  }

  try {
    const fixture = deps.loadFixture(system.slug, endpoint.slug, scenario)
    const now = deps.now ? deps.now() : new Date()
    const placeholders: Record<string, string> = {}
    const fnCtx = {
      request: {
        method: req.method,
        path: req.path,
        pathParams: ctx.pathParams,
        query: Object.fromEntries([...ctx.query.keys()].map((k) => [k, ctx.query.getAll(k)])),
        headers: ctx.headers,
        body: ctx.body,
      },
      now,
      seed: `${profileId ?? 'none'}:${endpoint.slug}`,
    }
    const functions = deps.catalog.resolveFunctions
      ? deps.catalog.resolveFunctions(system.slug, endpoint.slug)
      : new Map()
    // One group map per request, shared by the body and header renders below,
    // so a grouped `{{uuid:X}}` in a response header and in the body resolve to
    // the same id (#36). A fresh map each request keeps two requests to one
    // fixture independent — a group name is an author's label, not a seed.
    const uuidGroups = new Map<string, string>()
    // `fnCtx.seed` is already `${profileId ?? 'none'}:${endpoint.name}` —
    // reused as-is as the seedMaterial half of each placeholder's seed.
    const faker = SHARED_FAKER
    const seedMaterial = fnCtx.seed
    const opts = { fnCtx, functions, uuid: deps.uuid, uuidGroups, faker, seedMaterial }
    const body = resolveTemplate(fixture.body, ctx, now, placeholders, opts)
    if (compiled) {
      const issues = compiled.validateResponseBody(fixture.status, body)
      if (issues.length > 0) {
        setValidation(trace, 'response', 'failed', issues)
        traceError(trace, 'response_schema_invalid', 'generated response does not match schema')
        return jsonResult(500, {
          error: 'generated response does not match schema',
          endpoint: endpoint.slug,
          scenario,
          details: issues,
        })
      }
      setValidation(trace, 'response', 'ok')
    }
    const headers = {
      'content-type': 'application/json',
      // Headers always render as strings — #12 type preservation is bodies-only.
      ...(resolveTemplate(fixture.headers ?? {}, ctx, now, placeholders, {
        ...opts,
        stringOnly: true,
        pathPrefix: 'headers',
      }) as Record<string, string>),
    }
    trace.placeholders = placeholders
    trace.outcome = 'fixture'
    if (fixture.delay !== undefined) {
      const ms = parseDelayMs(fixture.delay)
      if (ms > 0) {
        trace.delayMs = ms
        await (deps.sleep ?? realSleep)(ms)
      }
    }
    return { status: fixture.status, headers, bodyBytes: Buffer.from(JSON.stringify(body)) }
  } catch (err) {
    if (
      err instanceof PlaceholderError ||
      err instanceof FixtureError ||
      err instanceof DurationError
    ) {
      traceError(trace, err instanceof PlaceholderError ? err.code : 'template_error', err.message)
      return jsonResult(500, { error: err.message, endpoint: endpoint.slug, scenario })
    }
    throw err
  }
}

function traceError(trace: RouteTrace, code: string, message: string): void {
  trace.outcome = 'error'
  trace.error = { code, message }
}

/**
 * How many validation issues a trace keeps per side. Ajv with `allErrors` can
 * report one per offending node, so an entirely wrong body would otherwise
 * write an unbounded array into every log entry; the full count is kept beside
 * the list so the UI can say how many were dropped.
 */
export const MAX_TRACED_VALIDATION_ISSUES = 20

function setValidation(
  trace: RouteTrace,
  side: 'request' | 'response',
  result: ValidationResult,
  issues: SchemaIssue[] = [],
): void {
  const validation: NonNullable<RouteTrace['validation']> = { ...trace.validation, [side]: result }
  if (issues.length > 0) {
    validation.issues = {
      ...validation.issues,
      [side]: { list: issues.slice(0, MAX_TRACED_VALIDATION_ISSUES), total: issues.length },
    }
  }
  trace.validation = validation
}

// A sequence advances one step per served call and sticks on its last step;
// the progress counter lives in the store, keyed to the exact steps array.
async function resolveScenarioSelection(
  selection: ScenarioSelection | undefined,
  endpoint: EndpointDef,
  profileId: string,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<string> {
  if (!Array.isArray(selection)) {
    trace.scenarioSource = selection === undefined ? 'implicit' : 'pin'
    return selection ?? implicitScenario(deps.passthroughAsDefault)
  }
  if (selection.length === 0) {
    trace.scenarioSource = 'implicit'
    return implicitScenario(deps.passthroughAsDefault)
  }
  const served = await deps.advanceScenarioProgress(profileId, endpoint.slug, selection)
  const step = Math.min(served, selection.length)
  trace.scenarioSource = 'sequence'
  trace.sequence = { step, of: selection.length, served }
  return selection[step - 1]
}

async function runResolver(
  system: SystemDef,
  endpoint: EndpointDef,
  slug: string,
  profileId: string | null,
  ownerless: boolean,
  ctx: RequestContext,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<{ ok: true; scenario: string } | { ok: false; result: RouteResult }> {
  let compiled: CompiledResolver | null
  try {
    compiled = deps.getCompiledResolver(system.slug, endpoint.slug, slug)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    traceError(trace, 'resolver_compile_error', message)
    return {
      ok: false,
      result: jsonResult(500, {
        error: 'scenario resolver failed to compile',
        endpoint: endpoint.slug,
        scenario: slug,
        message,
      }),
    }
  }
  if (!compiled) {
    traceError(
      trace,
      'resolver_missing',
      `scenario "${slug}" is resolver-backed but no compiled resolver was found for endpoint "${endpoint.slug}"`,
    )
    return {
      ok: false,
      result: jsonResult(500, {
        error: 'scenario resolver is missing',
        endpoint: endpoint.slug,
        scenario: slug,
      }),
    }
  }

  const ownerType: DynamicOwnerType = profileId ? 'profile' : 'global'
  const ownerKey = profileId ?? system.slug
  const history = await deps.getDynamicHistory(ownerType, ownerKey, endpoint.slug, slug)
  const input: ResolverInput = {
    request: {
      method: endpoint.method,
      path: endpoint.path,
      pathParams: ctx.pathParams,
      query: queryToRecord(ctx.query),
      headers: ctx.headers,
      body: ctx.body,
    },
    history,
    profileId,
  }
  // Isolate the resolver's input from the live request context: runResolver
  // runs before request-schema validation, captureProfileKeys, and template
  // resolution, all of which still read ctx. A resolver that mutates its input
  // by reference must not be able to corrupt the response served afterward.
  const isolatedInput = structuredClone(input)

  let returned: unknown
  try {
    returned = compiled.invoke(isolatedInput, deps.dynamicResolverTimeoutMs ?? DEFAULT_DYNAMIC_TIMEOUT_MS)
  } catch (err) {
    if (err instanceof ResolverTimeoutError) {
      traceError(trace, 'resolver_timeout', err.message)
    } else {
      traceError(trace, 'resolver_threw', err instanceof Error ? err.message : String(err))
    }
    return { ok: false, result: jsonResult(500, { error: 'scenario resolver failed', endpoint: endpoint.slug, scenario: slug }) }
  }

  // Return invariant: a fixture-backed declared slug, or "real". A
  // resolver-backed slug (including this one) would chain resolvers — rejected.
  if (
    typeof returned !== 'string' ||
    !(
      returned === REAL_SCENARIO ||
      (returned in endpoint.scenarios && !endpoint.resolverScenarios.includes(returned))
    )
  ) {
    traceError(
      trace,
      'resolver_bad_return',
      `resolver "${slug}" returned an invalid scenario: ${JSON.stringify(returned)}`,
    )
    return {
      ok: false,
      result: jsonResult(500, {
        error: 'scenario resolver returned an invalid scenario',
        endpoint: endpoint.slug,
        scenario: slug,
        returned,
      }),
    }
  }

  await deps.appendDynamicHistory(ownerType, ownerKey, endpoint.slug, slug, returned, ownerless)
  return { ok: true, scenario: returned }
}

function queryToRecord(query: URLSearchParams): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const key of new Set(query.keys())) out[key] = query.getAll(key)
  return out
}

async function resolveProfileId(
  endpoint: EndpointDef,
  ctx: RequestContext,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<{ ok: true; profileId: string } | { ok: false; result: RouteResult }> {
  if (!endpoint.profileIdSelector) {
    traceError(
      trace,
      'no_profile_selector',
      `profiled endpoint "${endpoint.slug}" has no profileIdSelector`,
    )
    return {
      ok: false,
      result: jsonResult(500, {
        error: `profiled endpoint "${endpoint.slug}" has no profileIdSelector`,
        endpoint: endpoint.slug,
      }),
    }
  }
  const selector = parseProfileIdSelector(endpoint.profileIdSelector)
  const value = extractProfileIdValue(selector, ctx)
  if (value === null) {
    traceError(
      trace,
      'selector_unresolved',
      `profile ID selector "${endpoint.profileIdSelector}" did not resolve`,
    )
    return {
      ok: false,
      result: jsonResult(400, {
        error: `profile ID selector "${endpoint.profileIdSelector}" did not resolve`,
        endpoint: endpoint.slug,
      }),
    }
  }
  if (selector.source !== 'profileKey') {
    trace.profileResolution = {
      selector: endpoint.profileIdSelector,
      value: String(value),
      via: 'direct',
    }
    return { ok: true, profileId: String(value) }
  }

  const key = String(value)
  const mapping = await deps.getProfileKeyMapping(selector.namespace, key)
  if (!mapping) {
    traceError(
      trace,
      'mapping_not_found',
      `no profile key mapping for ${selector.namespace}/${key}`,
    )
    return {
      ok: false,
      result: jsonResult(404, {
        error: 'profile_key_mapping_not_found',
        namespace: selector.namespace,
        key,
        endpoint: endpoint.slug,
      }),
    }
  }
  trace.profileResolution = {
    selector: endpoint.profileIdSelector,
    value: key,
    via: { namespace: selector.namespace, key },
  }
  return { ok: true, profileId: mapping.profileId }
}

async function captureProfileKeys(
  system: SystemDef,
  endpoint: EndpointDef,
  profileId: string,
  ownerless: boolean,
  ctx: RequestContext,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<RouteResult | null> {
  for (const capture of endpoint.captureProfileKeys ?? []) {
    const selector = parseSelector(capture.keySelector)
    const value = extractScalar(selector, ctx)
    if (value === null) {
      traceError(
        trace,
        'capture_unresolved',
        `profile key selector "${capture.keySelector}" did not resolve`,
      )
      return jsonResult(400, {
        error: `profile key selector "${capture.keySelector}" did not resolve`,
        endpoint: endpoint.slug,
        namespace: capture.namespace,
      })
    }
    try {
      await deps.captureProfileKeyMapping(
        {
          namespace: capture.namespace,
          key: String(value),
          profileId,
          capturedBy: { system: system.slug, endpoint: endpoint.slug },
        },
        ownerless,
      )
      trace.captures = [...(trace.captures ?? []), { namespace: capture.namespace, key: String(value) }]
    } catch (err) {
      if (err instanceof ProfileKeyMappingConflictError) {
        traceError(
          trace,
          'mapping_conflict',
          `${err.namespace}/${err.key} already mapped to ${err.existingProfileId}`,
        )
        return jsonResult(409, {
          error: 'profile_key_mapping_conflict',
          namespace: err.namespace,
          key: err.key,
          existingProfileId: err.existingProfileId,
          newProfileId: err.newProfileId,
        })
      }
      throw err
    }
  }
  return null
}

async function forwardUnmatched(
  system: SystemDef,
  req: IncomingRequest,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<RouteResult> {
  trace.scenarioSource = 'unmatched_policy'
  const baseUrl = deps.env[system.baseUrlEnv]
  if (!baseUrl) {
    traceError(trace, 'missing_base_url', `environment variable ${system.baseUrlEnv} is not set`)
    return jsonResult(502, {
      error: `environment variable ${system.baseUrlEnv} is not set`,
      system: system.slug,
    })
  }
  const identity = resolveClientIdentity(system, deps.env)
  if (!identity.ok) {
    traceError(trace, identity.code, identity.message)
    return jsonResult(500, { error: identity.message, system: system.slug })
  }
  const targetUrl = `${baseUrl}${req.path}${req.search}`
  const startedAt = Date.now()
  let proxied: ProxiedResponse
  try {
    proxied = await deps.passthrough({
      baseUrl,
      method: req.method,
      path: req.path,
      search: req.search,
      headers: req.headers,
      rawBody: req.rawBody,
      timeoutMs: deps.timeoutMs,
      ...(identity.identity && { clientIdentity: { system: system.slug, ...identity.identity } }),
    })
  } catch (err) {
    const message = passthroughFailureMessage(err)
    traceError(trace, 'passthrough_failed', `passthrough to ${targetUrl} failed: ${message}`)
    return jsonResult(502, {
      error: 'passthrough request failed',
      system: system.slug,
      upstream: targetUrl,
      message,
    })
  }
  trace.outcome = 'passthrough'
  trace.upstream = {
    url: targetUrl,
    status: proxied.status,
    durationMs: Date.now() - startedAt,
  }
  return { status: proxied.status, headers: proxied.headers, bodyBytes: proxied.bodyBytes }
}

async function proxy(
  system: SystemDef,
  endpoint: EndpointDef,
  req: IncomingRequest,
  ctx: RequestContext,
  deps: RouterDeps,
  trace: RouteTrace,
): Promise<RouteResult> {
  const baseUrl = deps.env[system.baseUrlEnv]
  if (!baseUrl) {
    // Startup validation guarantees this is set when passthrough is the
    // configured default; otherwise explicit passthrough selections can still
    // reach this defensive, self-explaining route-time error.
    traceError(trace, 'missing_base_url', `environment variable ${system.baseUrlEnv} is not set`)
    return jsonResult(500, {
      error: `environment variable ${system.baseUrlEnv} is not set`,
      endpoint: endpoint.slug,
    })
  }
  const identity = resolveClientIdentity(system, deps.env)
  if (!identity.ok) {
    traceError(trace, identity.code, identity.message)
    return jsonResult(500, { error: identity.message, endpoint: endpoint.slug })
  }
  checkRequestSchemaDrift(system, endpoint, ctx, deps, trace)
  const targetUrl = `${baseUrl}${req.path}${req.search}`
  const startedAt = Date.now()
  let proxied: ProxiedResponse
  try {
    proxied = await deps.passthrough({
      baseUrl,
      method: req.method,
      path: req.path,
      search: req.search,
      headers: req.headers,
      rawBody: req.rawBody,
      timeoutMs: deps.timeoutMs,
      ...(identity.identity && { clientIdentity: { system: system.slug, ...identity.identity } }),
    })
  } catch (err) {
    const message = passthroughFailureMessage(err)
    traceError(trace, 'passthrough_failed', `passthrough to ${targetUrl} failed: ${message}`)
    return jsonResult(502, {
      error: 'passthrough request failed',
      endpoint: endpoint.slug,
      upstream: targetUrl,
      message,
    })
  }
  trace.outcome = 'passthrough'
  trace.upstream = {
    url: targetUrl,
    status: proxied.status,
    durationMs: Date.now() - startedAt,
  }
  checkResponseSchemaDrift(system, endpoint, proxied, deps, trace)
  return { status: proxied.status, headers: proxied.headers, bodyBytes: proxied.bodyBytes }
}

function passthroughFailureMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err)
  const code = err instanceof Error ? errorCode((err as Error & { cause?: unknown }).cause) : null
  return code ? `${message} (${code})` : message
}

function errorCode(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const maybeCode = (value as { code?: unknown }).code
  if (typeof maybeCode === 'string') return maybeCode
  const maybeErrors = (value as { errors?: unknown }).errors
  if (!Array.isArray(maybeErrors)) return null
  for (const nested of maybeErrors) {
    const nestedCode = errorCode(nested)
    if (nestedCode) return nestedCode
  }
  return null
}

// Warn-only drift probe: a real request that violates the schema (parameters
// or body) means the caller (or the schema) has drifted from what's
// documented. Mirrors checkResponseSchemaDrift below; never blocks the
// passthrough request. A clean check records `ok` rather than nothing, so
// "checked and passed" stays distinguishable from "never checked" — the
// early returns above are the only paths that leave the side unset.
function checkRequestSchemaDrift(
  system: SystemDef,
  endpoint: EndpointDef,
  ctx: RequestContext,
  deps: RouterDeps,
  trace: RouteTrace,
): void {
  const compiled = deps.schemas?.get(schemaKey(system.slug, endpoint.slug))
  if (!compiled) return
  const issues = [...compiled.validateRequestParams(ctx), ...compiled.validateRequestBody(ctx.body)]
  setValidation(trace, 'request', issues.length > 0 ? 'drift_warning' : 'ok', issues)
}

// Warn-only drift probe: a real upstream response that violates _schema.json
// means the schema (and therefore the mocks validated against it) has drifted
// from reality. Never blocks or modifies the proxied response. A non-JSON or
// unparseable body is left unchecked — no schema was applied, so neither `ok`
// nor `drift_warning` would be true.
function checkResponseSchemaDrift(
  system: SystemDef,
  endpoint: EndpointDef,
  proxied: ProxiedResponse,
  deps: RouterDeps,
  trace: RouteTrace,
): void {
  const compiled = deps.schemas?.get(schemaKey(system.slug, endpoint.slug))
  if (!compiled) return
  const contentType = proxied.headers['content-type'] ?? ''
  if (!contentType.includes('json')) return
  let body: unknown
  try {
    body = JSON.parse(proxied.bodyBytes.toString('utf8'))
  } catch {
    return
  }
  const issues = compiled.validateResponseBody(proxied.status, body)
  setValidation(trace, 'response', issues.length > 0 ? 'drift_warning' : 'ok', issues)
}

function findEndpoint(
  system: SystemDef,
  method: string,
  path: string,
): { endpoint: EndpointDef; pathParams: Record<string, string> } | null {
  for (const endpoint of system.endpoints) {
    if (endpoint.method.toUpperCase() !== method.toUpperCase()) continue
    const pathParams = matchPath(pathTemplateFor(endpoint.path), path)
    if (pathParams) return { endpoint, pathParams }
  }
  return null
}

const pathTemplates = new Map<string, PathTemplate>()

function pathTemplateFor(raw: string): PathTemplate {
  let template = pathTemplates.get(raw)
  if (!template) {
    template = parsePathTemplate(raw)
    pathTemplates.set(raw, template)
  }
  return template
}
