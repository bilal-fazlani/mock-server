export const PROFILE_QUERY_MAX_LENGTH = 200

/** The home list's search box value: trimmed, and absent when blank. */
export function normalizeProfileQuery(raw: unknown): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string') return undefined
  return value.trim().slice(0, PROFILE_QUERY_MAX_LENGTH) || undefined
}

export function profileSearchHref(query: string): string {
  const trimmed = query.trim()
  return trimmed ? `/ui?q=${encodeURIComponent(trimmed)}` : '/ui'
}
