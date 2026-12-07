import { withControlApiErrors } from '../../../../../../../../lib/control-api/errors'
import { scenarioView } from '../../../../../../control-api/catalog'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ system: string; endpoint: string; slug: string }> }

// Serves the catalog-style rendering of ONE declared scenario for the picker
// response modal; the UI never offers the modal for `real` or dangling pins.
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { system, endpoint, slug } = await params
  return withControlApiErrors(async () =>
    Response.json({ view: await scenarioView(system, endpoint, slug) }),
  )
}
