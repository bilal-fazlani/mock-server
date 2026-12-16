import { awaitLogCount, parseLogWait } from '../../../../lib/logs/long-poll'
import { listLogEntries, listLogSummaries, parseValidationFilter } from '../../../../lib/logs/store'
import { getDb } from '../../../../lib/profiles/store'
import { toLogEntryView, toLogSummaryView } from '../../logs/types'

export const dynamic = 'force-dynamic'

const MAX_LIMIT = 200

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const requestedLimit = Number.parseInt(params.get('limit') ?? '', 10)
  const db = await getDb()
  const options = {
    profileId: params.get('profile') || undefined,
    endpoint: params.get('endpoint') || undefined,
    errorsOnly: params.get('errorsOnly') === '1',
    // An unrecognised value is dropped rather than rejected: the list is a
    // narrowing convenience, and a bad one should not fail the page's poll.
    validation: parseValidationFilter(params.get('validation')),
    logIdQuery: params.get('logId') || undefined,
    traceId: params.get('traceId') || undefined,
    status: params.get('status') || undefined,
    method: params.get('method') || undefined,
    system: params.get('system') || undefined,
    kind: params.get('kind') || undefined,
    text: params.get('text')?.trim() || undefined,
    scenario: params.get('scenario') || undefined,
    key: params.get('key') || undefined,
    keyNamespace: params.get('namespace') || undefined,
    sinceId: params.get('since') || undefined,
    beforeId: params.get('before') || undefined,
    limit: Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), MAX_LIMIT)
      : undefined,
  }
  // `minCount`/`waitMs` hold the request open until the filtered count reaches
  // the threshold — one bounded wait in place of a caller's polling loop.
  const wait = parseLogWait(params.get('minCount'), params.get('waitMs'))
  const matched = wait ? await awaitLogCount(db, options, wait, request.signal) : undefined
  // Only the literal `full` opts into full payloads (request/response bodies
  // included); any other value — or an absent param — keeps the lighter
  // summary projection the live-polling list defaults to. Same lenient-param
  // style as `errorsOnly`/`validation` above.
  const entries =
    params.get('include') === 'full'
      ? (await listLogEntries(db, options)).map(toLogEntryView)
      : (await listLogSummaries(db, options)).map(toLogSummaryView)
  // `matched` is absent unless a wait was asked for, so an ordinary listing's
  // body is exactly what it was before this parameter existed.
  return Response.json(matched === undefined ? { entries } : { entries, matched })
}
