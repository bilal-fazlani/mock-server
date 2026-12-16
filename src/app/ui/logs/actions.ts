'use server'

import { revalidatePath } from 'next/cache'
import { countLogEntries, deleteLogEntries, type ListLogsOptions } from '../../../lib/logs/store'
import { getDb } from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { logLabels } from './labels'
import { logSearchListOptions, parseLogSearch } from './search'

const COUNT_CAP = 1_000_000

function searchOptions(query: unknown): ListLogsOptions {
  const text = typeof query === 'string' ? query : ''
  return logSearchListOptions(parseLogSearch(text, logLabels(getRuntime().catalog).keyNamespaces))
}

/** How many entries the search matches, and how many there are in all, for the clear dialogs. */
export async function countLogsAction(query: unknown): Promise<{ matching: number; total: number }> {
  const db = await getDb()
  const [matching, total] = await Promise.all([
    countLogEntries(db, searchOptions(query), COUNT_CAP),
    countLogEntries(db, {}, COUNT_CAP),
  ])
  return { matching, total }
}

/** Deletes the entries the search matches, or every entry. Returns how many went. */
export async function clearLogsAction(scope: unknown, query: unknown): Promise<number> {
  if (scope !== 'matching' && scope !== 'all') throw new Error('scope must be "matching" or "all"')
  const deleted = await deleteLogEntries(await getDb(), scope === 'all' ? {} : searchOptions(query))
  revalidatePath('/ui/logs')
  return deleted
}
