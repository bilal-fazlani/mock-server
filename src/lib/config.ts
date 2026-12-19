import path from 'node:path'
import { BindAddressError, parseBindAddress as parseBindAddressValue } from './bind-address'

export type UnmockedUsers = 'ERROR' | 'DEFAULT_MOCK' | 'REAL'
export type UnmatchedEndpoints = 'ERROR' | 'REAL'
export type ConsoleLogLevel = 'info' | 'warn' | 'error'
export type LogFormat = 'text' | 'json'

export class ConfigError extends Error {}

const UNMOCKED_USERS_VALUES: UnmockedUsers[] = ['ERROR', 'DEFAULT_MOCK', 'REAL']
const UNMATCHED_ENDPOINTS_VALUES: UnmatchedEndpoints[] = ['ERROR', 'REAL']
const CONSOLE_LOG_LEVEL_VALUES: ConsoleLogLevel[] = ['info', 'warn', 'error']
const LOG_FORMAT_VALUES: LogFormat[] = ['text', 'json']

// The listen address is validated by the same module serve-main.ts uses before
// the server starts; this wrapper only gives the startup gate its ConfigError.
export function parseBindAddress(raw: string | undefined): string {
  try {
    return parseBindAddressValue(raw)
  } catch (err) {
    if (err instanceof BindAddressError) throw new ConfigError(err.message)
    throw err
  }
}

export const DEFAULT_ADMIN_PORT = 3000

export function parseAdminPort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_ADMIN_PORT
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    throw new ConfigError(`PORT must be an integer from 1 to 65535, got "${raw}"`)
  }
  return n
}

export function parsePassthroughAsDefault(raw: string | undefined): boolean {
  if (raw === undefined) return false
  const upper = raw.toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE') return false
  throw new ConfigError(
    `PASSTHROUGH_AS_DEFAULT must be either true or false, got "${raw}"`,
  )
}

// What a profiled endpoint does when a request resolves a profile ID that has no
// profile behind it. DEFAULT_MOCK is the default so a freshly authored catalog
// answers the first curl: every endpoint is required to declare a `default`
// scenario, so there is always something sensible to serve, and rejecting a
// request the catalog is fully equipped to answer reads as the tool being broken
// at exactly the moment someone is deciding whether it works. The signal is not
// lost — the router marks the choice `scenarioSource: 'unmocked_policy'`, which
// raises the console line to `warn` and is queryable on the request log. Set
// ERROR to get the loud 404 back for a suite that wants unresolved profiles fatal.
export function parseUnmockedUsers(raw: string | undefined): UnmockedUsers {
  if (raw === undefined) return 'DEFAULT_MOCK'
  const upper = raw.toUpperCase()
  if (!UNMOCKED_USERS_VALUES.includes(upper as UnmockedUsers)) {
    throw new ConfigError(
      `UNMOCKED_USERS must be one of ${UNMOCKED_USERS_VALUES.join(', ')}, got "${raw}"`,
    )
  }
  return upper as UnmockedUsers
}

// What a system port does with a request that matches none of its endpoints.
// ERROR is the default because a quiet call to a real upstream from a test suite
// is the worst outcome, and there is no `default` scenario to fall back on when
// no endpoint matched. Separate from UNMOCKED_USERS, which applies only after an
// endpoint matched.
export function parseUnmatchedEndpoints(raw: string | undefined): UnmatchedEndpoints {
  if (raw === undefined) return 'ERROR'
  const upper = raw.toUpperCase()
  if (!UNMATCHED_ENDPOINTS_VALUES.includes(upper as UnmatchedEndpoints)) {
    throw new ConfigError(
      `UNMATCHED_ENDPOINTS must be one of ${UNMATCHED_ENDPOINTS_VALUES.join(', ')}, got "${raw}"`,
    )
  }
  return upper as UnmatchedEndpoints
}

export function parseConsoleLogLevel(raw: string | undefined): ConsoleLogLevel {
  if (raw === undefined) return 'info'
  const lower = raw.toLowerCase()
  if (!CONSOLE_LOG_LEVEL_VALUES.includes(lower as ConsoleLogLevel)) {
    throw new ConfigError(
      `MOCK_CONSOLE_LOG_LEVEL must be one of ${CONSOLE_LOG_LEVEL_VALUES.join(', ')}, got "${raw}"`,
    )
  }
  return lower as ConsoleLogLevel
}

// How every console line is serialized: "text" (the human one-liner, default)
// or "json" (one ECS-style object per line for a log aggregator). Orthogonal to
// MOCK_CONSOLE_LOG_LEVEL, which decides *whether* a line is written at all.
// Text stays the default because this ships as an npx binary people run in
// their own terminal.
export function parseLogFormat(raw: string | undefined): LogFormat {
  if (raw === undefined) return 'text'
  const lower = raw.toLowerCase()
  if (!LOG_FORMAT_VALUES.includes(lower as LogFormat)) {
    throw new ConfigError(
      `MOCK_LOG_FORMAT must be one of ${LOG_FORMAT_VALUES.join(', ')}, got "${raw}"`,
    )
  }
  return lower as LogFormat
}

export const ENVIRONMENT_NAME_MAX_LENGTH = 40

// A free-text label for this deployment ("staging", "dev-bilal"), shown in the UI header.
export function parseEnvironmentName(raw: string | undefined): string | null {
  const name = raw?.trim() ?? ''
  if (name === '') return null
  if (name.length > ENVIRONMENT_NAME_MAX_LENGTH) {
    throw new ConfigError(
      `MOCK_ENVIRONMENT_NAME must be at most ${ENVIRONMENT_NAME_MAX_LENGTH} characters, got ${name.length}`,
    )
  }
  return name
}

export function parseResolverHistoryLimit(raw: string | undefined): number {
  if (raw === undefined) return 10
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1) {
    throw new ConfigError(`RESOLVER_HISTORY_LIMIT must be a positive integer, got "${raw}"`)
  }
  return n
}

export const TTL_UNIT_SECONDS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 }

// Shared grammar for the TTL-duration env vars: <positive-integer><unit> where
// unit is s|m|h|d (e.g. "30m", "24h", "7d"). Unset/empty falls back to
// `fallbackSeconds`. Anything else — missing unit, unsupported unit, zero,
// non-integer, or compound like "1d12h" — is a startup-fatal ConfigError.
function parseTtlSeconds(name: string, raw: string | undefined, fallbackSeconds: number): number {
  if (raw === undefined || raw === '') return fallbackSeconds
  const match = /^(\d+)(s|m|h|d)$/.exec(raw)
  if (!match) {
    throw new ConfigError(
      `${name} must be a positive duration like "24h", "30m", or "7d" (units s|m|h|d), got "${raw}"`,
    )
  }
  const count = Number(match[1])
  if (count < 1) {
    throw new ConfigError(`${name} must be greater than zero, got "${raw}"`)
  }
  return count * TTL_UNIT_SECONDS[match[2]]
}

const MAX_PROFILE_TTL_SECONDS = 365 * 86400

/**
 * Seconds in a profile ttl: a positive whole number of minutes, hours or days
 * ("30m", "24h", "7d") up to 365d. Null for anything else, seconds included.
 */
export function profileTtlSeconds(raw: string): number | null {
  const match = /^(\d+)(m|h|d)$/.exec(raw)
  if (!match || Number(match[1]) < 1) return null
  const seconds = Number(match[1]) * TTL_UNIT_SECONDS[match[2]]
  return seconds <= MAX_PROFILE_TTL_SECONDS ? seconds : null
}

export const PROFILE_TTL_RULE = 'a whole number of minutes, hours or days (m|h|d) from 1m to 365d'

// Parse REQUEST_LOG_TTL_DURATION into seconds for the requestLogs TTL index.
// Unset/empty defaults to one day, matching the pre-config behavior.
export function parseRequestLogTtlSeconds(raw: string | undefined): number {
  return parseTtlSeconds('REQUEST_LOG_TTL_DURATION', raw, 86400)
}

// Parse REQUEST_LOG_REDACT_FIELDS: a comma-separated list of extra names whose
// values are stored as [REDACTED] in request logs — header names, query and form
// parameter names, and JSON body keys, matched whole and case-insensitively. It
// only adds to the built-in rule in src/lib/logs/redact.ts; nothing turns that off.
export function parseRequestLogRedactFields(raw: string | undefined): string[] {
  if (raw === undefined) return []
  const names = raw
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '')
  const invalid = names.find((name) => /\s/.test(name))
  if (invalid !== undefined) {
    throw new ConfigError(
      `REQUEST_LOG_REDACT_FIELDS must be a comma-separated list of names without spaces, got "${raw}"`,
    )
  }
  return names
}

// Parse RESOLVER_HISTORY_TTL_DURATION into seconds. This bounds ONLY the
// resolver-history windows of owner-less callers — a profile ID that resolved
// from the request but has no profile document (UNMOCKED_USERS=DEFAULT_MOCK on
// a resolver-backed scenario). Those keys are minted from arbitrary caller
// input and no owner deletion ever cleans them up. History belonging to a real
// profile or a global-mock selection carries no expiry and is kept
// indefinitely; see src/lib/dynamic/history-store.ts.
export function parseResolverHistoryTtlSeconds(raw: string | undefined): number {
  return parseTtlSeconds('RESOLVER_HISTORY_TTL_DURATION', raw, 86400)
}

// Parse PROFILE_KEY_TTL_DURATION into seconds. The sibling of the resolver-history
// window, for the other artefact an owner-less caller leaves behind: a profile-key
// mapping captured for a profile ID that has no profile document. Those rows are
// minted from arbitrary caller input and no owner deletion ever reaches them, and
// because (namespace, key) is uniquely indexed a stale one *blocks* that key for a
// real profile with a 409. Mappings owned by a real profile carry no expiry and are
// kept indefinitely; see src/lib/profiles/store.ts.
export function parseProfileKeyTtlSeconds(raw: string | undefined): number {
  return parseTtlSeconds('PROFILE_KEY_TTL_DURATION', raw, 86400)
}

// Parse PROFILE_API_TTL_DURATION: the expiry a profile created through the control
// API starts with when its PUT names none. Returns the duration as given, because
// each profile stores its own and slides by it; `off` returns null (no expiry).
// Profiles created in the UI never take this default.
export function parseProfileApiTtl(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return '1d'
  if (raw.toLowerCase() === 'off') return null
  if (profileTtlSeconds(raw) === null) {
    throw new ConfigError(
      `PROFILE_API_TTL_DURATION must be ${PROFILE_TTL_RULE} like "30m", "24h" or "7d", or off, got "${raw}"`,
    )
  }
  return raw
}

// Resolve the catalog directory from CATALOG_PATH. A relative value is
// resolved against the current working directory; an absolute value is used
// as-is. Defaults to ./catalog. The npx launcher always passes an absolute
// path here (its own cwd differs from the user's), so this stays cwd-agnostic.
//
// The catalog directory lives outside this project entirely (it's supplied
// by the user at runtime), so its resolved path is never used to require or
// bundle repo-internal modules. Without the turbopackIgnore hint, Next's
// output-file-tracing sees a dynamic path.resolve() argument feeding into
// later fs reads and — unable to prove it's confined to a safe subfolder —
// falls back to sweeping the entire project into the standalone build
// (leaking src/, tests/, docs/, etc.). See the "Encountered unexpected file
// in NFT list" build warning this silences.
export function resolveCatalogDir(raw: string | undefined): string {
  return path.resolve(/*turbopackIgnore: true*/ raw ?? 'catalog')
}
