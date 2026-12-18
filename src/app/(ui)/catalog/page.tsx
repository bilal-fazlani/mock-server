import { redirect } from 'next/navigation'
import { getRuntime } from '../../../lib/runtime'
import { CatalogView, catalogSystemHref } from './CatalogView'

export const dynamic = 'force-dynamic'

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ system?: string | string[] }>
}) {
  const { system } = await searchParams
  // Links shared before every system was on one page name it in the query string.
  if (typeof system === 'string') redirect(catalogSystemHref(system))
  const { catalog, passthroughAsDefault } = getRuntime()
  return (
    <CatalogView
      catalog={catalog}
      env={process.env}
      passthroughAsDefault={passthroughAsDefault}
    />
  )
}
