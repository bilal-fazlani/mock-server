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
