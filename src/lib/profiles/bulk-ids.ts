/** What to do with a bulk-entered ID that already has a profile. */
export type ExistingProfilePolicy = 'skip' | 'overwrite'

export interface ProfileIdList {
  /** Distinct IDs, in the order first entered. */
  ids: string[]
  /** How many entries repeated an ID already in `ids`. */
  duplicates: number
}

/**
 * Splits a pasted list of profile IDs: one per line, or separated by commas,
 * semicolons, tabs or spaces — a spreadsheet column, a CSV row and a typed list
 * all parse the same way.
 */
export function parseProfileIdList(text: string): ProfileIdList {
  const entries = text.split(/[\s,;]+/).filter(Boolean)
  const ids = [...new Set(entries)]
  return { ids, duplicates: entries.length - ids.length }
}

export function parseExistingProfilePolicy(value: unknown): ExistingProfilePolicy {
  return value === 'overwrite' ? 'overwrite' : 'skip'
}

export interface BulkSavePlan {
  /** IDs to write, in entry order. */
  save: string[]
  created: string[]
  overwritten: string[]
  skipped: string[]
}

export function planBulkSave(
  ids: readonly string[],
  existing: ReadonlySet<string>,
  policy: ExistingProfilePolicy,
): BulkSavePlan {
  const created = ids.filter((id) => !existing.has(id))
  const taken = ids.filter((id) => existing.has(id))
  const overwritten = policy === 'overwrite' ? taken : []
  const skipped = policy === 'skip' ? taken : []
  const kept = new Set([...created, ...overwritten])
  return { save: ids.filter((id) => kept.has(id)), created, overwritten, skipped }
}

export function profileCount(n: number): string {
  return `${n} ${n === 1 ? 'profile' : 'profiles'}`
}

/** The outcome of a bulk save, carried to the profile list in its query string. */
export interface BulkSaveResult {
  created: number
  overwritten: number
  skipped: number
  /** The batch's shared modifiedAt, in epoch ms: marks the rows it saved. */
  at: number
}

function count(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
  return Number(value)
}

export function parseBulkSaveResult(
  params: Record<string, string | string[] | undefined>,
): BulkSaveResult | null {
  const created = count(params.created)
  const overwritten = count(params.overwritten)
  const skipped = count(params.skipped)
  const at = count(params.at)
  if (created === null || overwritten === null || skipped === null || at === null) return null
  return { created, overwritten, skipped, at }
}

export function bulkSaveMessage({ created, overwritten, skipped }: BulkSaveResult): string {
  if (created === 0 && overwritten > 0) return `Overwrote ${profileCount(overwritten)}.`
  const parts = [`Created ${profileCount(created)}.`]
  if (overwritten > 0) parts.push(`Overwrote ${overwritten} that already existed.`)
  if (skipped > 0) parts.push(`Skipped ${skipped} that already existed.`)
  return parts.join(' ')
}
