import { withControlApiErrors } from '../../../../../lib/control-api/errors'
import { getLog } from '../../../control-api/logs'
import { buildBodyHtml } from '../../../logs/body-html'
import { toLogEntryView } from '../../../logs/types'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ logId: string }> },
): Promise<Response> {
  const { logId } = await params
  return withControlApiErrors(async () => {
    const entry = await getLog(logId)
    const bodyHtml = await buildBodyHtml(entry.request, entry.response)
    return Response.json({ entry: toLogEntryView(entry), ...(bodyHtml && { bodyHtml }) })
  })
}
