import { parseLogWait } from '../../../../lib/logs/long-poll'
import { parseValidationFilter } from '../../../../lib/logs/store'
import { queryLogs } from '../../control-api/logs'

export const dynamic = 'force-dynamic'

const MAX_LIMIT = 200


export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const requestedLimit = Number.parseInt(params.get('limit') ?? '', 10)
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
  return Response.json(
    await queryLogs({
      options,
      // Only the literal `full` opts into full payloads (request/response bodies
      // included); any other value keeps the lighter summary projection.
      full: params.get('include') === 'full',
      wait: parseLogWait(params.get('minCount'), params.get('waitMs')),
      signal: request.signal,
    }),
  )
}
