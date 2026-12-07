import { errorResponse, withControlApiErrors } from '../../../../../../lib/control-api/errors'
import { clearGlobalMock, requireGlobalEndpoint, setGlobalMock } from '../../../../control-api/global-mocks'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ system: string; endpoint: string }> }

export async function PUT(request: Request, { params }: Ctx): Promise<Response> {
  const { system, endpoint } = await params
  return withControlApiErrors(async () => {
    requireGlobalEndpoint(system, endpoint)
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return errorResponse('request body is not valid JSON', 'invalid_json', 400)
    }
    const scenario = (body as { scenario?: unknown } | null)?.scenario
    return Response.json(await setGlobalMock(system, endpoint, scenario))
  })
}

export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const { system, endpoint } = await params
  return withControlApiErrors(async () => {
    await clearGlobalMock(system, endpoint)
    return new Response(null, { status: 204 })
  })
}
