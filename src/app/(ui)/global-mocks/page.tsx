import { getDb, listGlobalMockScenarios } from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { GlobalMocksForm } from './GlobalMocksForm'

export const dynamic = 'force-dynamic'

export default async function GlobalMocksPage() {
  const { catalog, passthroughAsDefault } = getRuntime()
  const selections = await listGlobalMockScenarios(await getDb())
  return (
    <GlobalMocksForm
      catalog={catalog}
      selections={selections}
      passthroughAsDefault={passthroughAsDefault}
      env={process.env}
    />
  )
}
