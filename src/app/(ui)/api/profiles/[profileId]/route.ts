import { errorResponse, withControlApiErrors } from '../../../../../lib/control-api/errors'
import { deleteProfile, getProfile, putProfile, type ProfileUpsert } from '../../../control-api/profiles'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ profileId: string }> }

export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { profileId } = await params
  return withControlApiErrors(async () => Response.json(await getProfile(profileId)))
}

export async function PUT(request: Request, { params }: Ctx): Promise<Response> {
  const { profileId } = await params
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse('request body is not valid JSON', 'invalid_json', 400)
  }
  return withControlApiErrors(async () =>
    Response.json(await putProfile(profileId, body as ProfileUpsert | null)),
  )
}

export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const { profileId } = await params
  await deleteProfile(profileId)
  return new Response(null, { status: 204 })
}
