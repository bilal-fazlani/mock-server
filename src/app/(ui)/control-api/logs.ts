import { ControlApiError } from '../../../lib/control-api/errors'
import { awaitLogCount, type LogWait } from '../../../lib/logs/long-poll'
import {
  getLogEntry,
  listLogEntries,
  listLogSummaries,
  type ListLogsOptions,
  type LogEntry,
} from '../../../lib/logs/store'
import { getDb } from '../../../lib/profiles/store'
import { toLogEntryView, toLogSummaryView, type LogEntryView, type LogSummaryView } from '../logs/types'

export interface LogQuery {
  options: ListLogsOptions
  full?: boolean
  wait?: LogWait
  signal?: AbortSignal
}

export async function queryLogs(
  query: LogQuery,
): Promise<{ entries: LogEntryView[] | LogSummaryView[]; matched?: boolean }> {
  const db = await getDb()
  // `minCount`/`waitMs` hold the request open until the filtered count reaches
  // the threshold — one bounded wait in place of a caller's polling loop.
  const matched = query.wait
    ? await awaitLogCount(db, query.options, query.wait, query.signal)
    : undefined
  const entries = query.full
    ? (await listLogEntries(db, query.options)).map(toLogEntryView)
    : (await listLogSummaries(db, query.options)).map(toLogSummaryView)
  // `matched` is absent unless a wait was asked for, so an ordinary listing's
  // body is exactly what it was before this parameter existed.
  return matched === undefined ? { entries } : { entries, matched }
}

export async function getLog(logId: string): Promise<LogEntry> {
  const entry = await getLogEntry(await getDb(), logId)
  if (!entry) throw new ControlApiError('not_found', 'log_not_found')
  return entry
}
