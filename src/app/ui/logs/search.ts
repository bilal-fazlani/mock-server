import type { ListLogsOptions } from '../../../lib/logs/store'
import { parseStatusRange } from '../../../lib/logs/status-filter'

/** Filters the logs search box understands, written `key:value`. */
export const LOG_SEARCH_KEYS = [
  'status',
  'method',
  'endpoint',
  'scenario',
  'profile',
  'key',
  'system',
  'is',
  'log',
  'trace',
] as const

export type LogSearchKey = (typeof LOG_SEARCH_KEYS)[number]

export const LOG_SEARCH_IS_VALUES = ['error', 'unmatched', 'admin'] as const

export interface LogSearch {
  filters: Partial<Record<LogSearchKey, string>>
  /** A `namespace:key` token, for a profile-key namespace the catalog captures. */
  scopedKey?: { namespace: string; key: string }
  /** Everything that isn't a `key:value` filter, matched anywhere. */
  text: string
}

const TOKEN = /(\S+?):("[^"]*"|\S*)/g

function isKey(key: string): key is LogSearchKey {
  return (LOG_SEARCH_KEYS as readonly string[]).includes(key)
}

export function parseLogSearch(query: string, namespaces: readonly string[] = []): LogSearch {
  const filters: LogSearch['filters'] = {}
  let scopedKey: LogSearch['scopedKey']
  const text = query
    .replace(TOKEN, (whole, rawKey: string, rawValue: string) => {
      const value = rawValue.replace(/^"|"$/g, '')
      const key = rawKey.toLowerCase()
      if (isKey(key)) {
        if (value) filters[key] = value
        return ' '
      }
      const namespace = namespaces.find((n) => n.toLowerCase() === key)
      if (!namespace) return whole
      if (value) scopedKey = { namespace, key: value }
      return ' '
    })
    .replace(/\s+/g, ' ')
    .trim()
  return { filters, ...(scopedKey && { scopedKey }), text }
}

/** The `/api/logs` query for a parsed search. */
export function logSearchApiParams(search: LogSearch): URLSearchParams {
  const params = new URLSearchParams()
  const { filters } = search
  if (filters.profile) params.set('profile', filters.profile)
  if (filters.endpoint) params.set('endpoint', filters.endpoint)
  if (filters.scenario) params.set('scenario', filters.scenario)
  if (filters.status) params.set('status', filters.status)
  if (filters.method) params.set('method', filters.method)
  if (filters.system) params.set('system', filters.system)
  if (filters.log) params.set('logId', filters.log)
  if (filters.trace) params.set('traceId', filters.trace)
  if (search.scopedKey) {
    params.set('key', search.scopedKey.key)
    params.set('namespace', search.scopedKey.namespace)
  } else if (filters.key) {
    params.set('key', filters.key)
  }
  if (filters.is === 'error') params.set('errorsOnly', '1')
  else if (filters.is) params.set('kind', filters.is)
  if (search.text) params.set('text', search.text)
  return params
}

function quote(value: string): string {
  return /\s/.test(value) ? `"${value}"` : value
}

/** `query` with its `key` filter set to `value`, or removed when `value` is empty. */
export function withLogSearchFilter(
  query: string,
  key: LogSearchKey,
  value: string | undefined,
  namespaces: readonly string[] = [],
): string {
  const { filters, scopedKey, text } = parseLogSearch(query, namespaces)
  const next = { ...filters, [key]: value }
  const tokens = LOG_SEARCH_KEYS.flatMap((k) => (next[k] ? [`${k}:${quote(next[k]!)}`] : []))
  const scoped = scopedKey ? [`${scopedKey.namespace}:${quote(scopedKey.key)}`] : []
  return [...tokens, ...scoped, text].filter(Boolean).join(' ')
}

export function logsHref(query: string): string {
  const trimmed = query.trim()
  return trimmed ? `/ui/logs?q=${encodeURIComponent(trimmed)}` : '/ui/logs'
}

/** Why each filter in `search` can never match, for filters whose value isn't valid. */
export function invalidLogFilters(search: LogSearch): string[] {
  const problems: string[] = []
  const { status, is } = search.filters
  if (status && !parseStatusRange(status)) {
    problems.push(`status:${status} isn't a status — use a code like 404 or a range like 4xx`)
  }
  if (is && !(LOG_SEARCH_IS_VALUES as readonly string[]).includes(is)) {
    problems.push(`is:${is} isn't recognised — use ${LOG_SEARCH_IS_VALUES.join(', ')}`)
  }
  return problems
}

/** The log store's options for a parsed search: what `/api/logs` builds from the same search. */
export function logSearchListOptions(search: LogSearch): ListLogsOptions {
  const { filters } = search
  return {
    profileId: filters.profile,
    endpoint: filters.endpoint,
    scenario: filters.scenario,
    status: filters.status,
    method: filters.method,
    system: filters.system,
    logIdQuery: filters.log,
    traceId: filters.trace,
    key: search.scopedKey?.key ?? filters.key,
    keyNamespace: search.scopedKey?.namespace,
    errorsOnly: filters.is === 'error',
    kind: filters.is && filters.is !== 'error' ? filters.is : undefined,
    text: search.text || undefined,
  }
}
