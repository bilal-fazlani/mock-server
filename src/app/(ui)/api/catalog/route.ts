import { catalogView } from '../../control-api/catalog'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  return Response.json(catalogView())
}
