import { resetProfile } from '../../../../control-api/profiles'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ profileId: string }> }

export async function POST(request: Request, { params }: Ctx): Promise<Response> {
  const { profileId } = await params

  let endpoint: string | undefined
  try {
    const body = (await request.json()) as { endpoint?: unknown } | null
    if (typeof body?.endpoint === 'string' && body.endpoint !== '') endpoint = body.endpoint
  } catch {
    // No body / malformed JSON → whole-profile reset.
  }

  await resetProfile(profileId, endpoint)
  return new Response(null, { status: 204 })
}
