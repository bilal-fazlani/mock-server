import { listGlobalMocks } from '../../control-api/global-mocks'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  return Response.json({ scenarios: await listGlobalMocks() })
}
