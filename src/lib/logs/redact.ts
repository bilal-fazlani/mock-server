/**
 * Keeps secrets out of the request log. A log entry is written to MongoDB and
 * served back through the UI, the control API and MCP, so a credential that
 * reaches it is readable by anyone with access to the admin port until the
 * entry expires. Routing, templating and `real` passthrough all run on the
 * original request before any of this is applied; only what is *stored* (and
 * the console line) changes.
 *
 * One rule decides what is sensitive, applied to every name a value travels
 * under: header names, query and form parameter names, JSON object keys, and
 * the names inside a fixture placeholder expression. A sensitive value is
 * replaced whole by `REDACTED`: no prefix, suffix or hash of it is kept.
 */

export const REDACTED = '[REDACTED]'

/** Names that are always sensitive, compared case-insensitively and whole. */
const SENSITIVE_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'pwd',
  'pin',
  'otp',
])

/**
 * Any name containing one of these is sensitive: `x-api-key`, `apiKey`,
 * `client_secret`, `access_token`, `X-Auth-Token`, `sessionId`, `password`.
 * `auth` excludes `author`/`authority`, which are ordinary field names.
 */
const SENSITIVE_PATTERN =
  /token|secret|pass(?:word|wd|code|phrase)|api[-_]?key|access[-_]?key|private[-_]?key|session|cookie|credential|auth(?!or)/i

/**
 * Names the pattern would catch but that carry no secret and are needed to
 * debug an auth failure: the challenge a server answers a 401 with.
 */
const NEVER_SENSITIVE = new Set(['www-authenticate', 'proxy-authenticate'])

export interface Redactor {
  isSensitive(name: string): boolean
  headers(headers: Record<string, string>): Record<string, string>
  /** A query string with or without its leading `?`; the shape is kept, only values change. */
  query(search: string): string
  /** Parsed JSON: every value under a sensitive key is replaced, at any depth. */
  json(value: unknown): unknown
  /** A fixture's `{{expression}} → resolved value` trace map. */
  placeholders(resolutions: Record<string, string>): Record<string, string>
}

/**
 * @param extraNames names from REQUEST_LOG_REDACT_FIELDS, treated as sensitive
 *   in addition to the built-in rule (exact, case-insensitive match).
 */
export function createRedactor(extraNames: readonly string[] = []): Redactor {
  const extra = new Set(extraNames.map((name) => name.toLowerCase()))

  const isSensitive = (name: string): boolean => {
    const lower = name.toLowerCase()
    if (extra.has(lower) || SENSITIVE_NAMES.has(lower)) return true
    if (NEVER_SENSITIVE.has(lower)) return false
    return SENSITIVE_PATTERN.test(lower)
  }

  const json = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(json)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, isSensitive(key) ? REDACTED : json(inner)]),
    )
  }

  return {
    isSensitive,
    headers: (headers) =>
      Object.fromEntries(
        Object.entries(headers).map(([name, value]) => [name, isSensitive(name) ? REDACTED : value]),
      ),
    query: (search) => redactParams(search, isSensitive),
    json,
    placeholders: (resolutions) =>
      Object.fromEntries(
        Object.entries(resolutions).map(([expression, value]) => [
          expression,
          namesIn(expression).some(isSensitive) ? REDACTED : value,
        ]),
      ),
  }
}

/**
 * Rewrites `a=1&b=2` (optionally `?`-prefixed) without re-encoding it: only the
 * value of a sensitive parameter changes, so everything else reads exactly as
 * it was sent. Also used for `application/x-www-form-urlencoded` bodies.
 */
function redactParams(search: string, isSensitive: (name: string) => boolean): string {
  const prefix = search.startsWith('?') ? '?' : ''
  const body = prefix ? search.slice(1) : search
  if (body === '') return search
  return (
    prefix +
    body
      .split('&')
      .map((pair) => {
        const eq = pair.indexOf('=')
        const rawName = eq === -1 ? pair : pair.slice(0, eq)
        if (!isSensitive(decodeParamName(rawName))) return pair
        // A bare flag (`?token`) carries no value to hide.
        return eq === -1 ? pair : `${rawName}=${REDACTED}`
      })
      .join('&')
  )
}

function decodeParamName(raw: string): string {
  try {
    return decodeURIComponent(raw.replaceAll('+', ' '))
  } catch {
    return raw
  }
}

/** The identifiers in a placeholder expression: `{{header:x-api-key}}` → header, x-api-key; `{{$.password}}` → password. */
function namesIn(expression: string): string[] {
  return expression.split(/[^A-Za-z0-9_-]+/).filter((part) => part !== '')
}

/**
 * Replaces every occurrence of `from` in the strings of `value`, at any depth.
 * Used to scrub the raw query string from places that quote the request URL —
 * a passthrough's upstream URL, its failure message and the 502 body built
 * from it — where no field name marks the secret.
 */
export function replaceInStrings(value: unknown, from: string, to: string): unknown {
  if (typeof value === 'string') return value.replaceAll(from, to)
  if (Array.isArray(value)) return value.map((inner) => replaceInStrings(inner, from, to))
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, replaceInStrings(inner, from, to)]),
  )
}
