import Link from 'next/link'
import { Lock } from 'lucide-react'
import type { Catalog, SystemDef } from '../../../lib/catalog/types'
import { DocsLink } from '../../components/DocsLink'
import { MethodBadge } from '../../components/MethodBadge'
import { Page } from '../../components/Page'
import { SchemaBadge } from '../../components/SchemaBadge'
import { Divider } from '../../components/ui/divider'
import { EmptyState } from '../../components/ui/empty-state'
import { Note } from '../../components/ui/note'
import { Stamp } from '../../components/ui/stamp'

/** The catalog page address that opens at the system `slug`. */
export function catalogSystemHref(slug: string): string {
  return `/catalog#${encodeURIComponent(slug)}`
}

export function CatalogView({
  catalog,
  env,
  passthroughAsDefault,
}: {
  catalog: Catalog
  env: Record<string, string | undefined>
  passthroughAsDefault: boolean
}) {
  const { systems } = catalog
  const endpointTotal = systems.reduce((n, system) => n + system.endpoints.length, 0)
  return (
    <Page
      title="Catalog"
      count={
        systems.length > 0
          ? `${plural(systems.length, 'system')} · ${plural(endpointTotal, 'endpoint')}`
          : undefined
      }
    >
      {systems.length === 0 ? (
        <EmptyState title="No endpoints defined in the catalog." />
      ) : (
        <div className="grid grid-cols-1 gap-space-6">
          {systems.map((system) => (
            <SystemEndpoints
              key={system.slug}
              system={system}
              baseUrl={env[system.baseUrlEnv]}
              passthroughAsDefault={passthroughAsDefault}
            />
          ))}
        </div>
      )}
    </Page>
  )
}

function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

function SystemEndpoints({
  system,
  baseUrl,
  passthroughAsDefault,
}: {
  system: SystemDef
  baseUrl: string | undefined
  passthroughAsDefault: boolean
}) {
  return (
    <section
      id={system.slug}
      aria-label={`${system.displayName} endpoints`}
      className="min-w-0 scroll-mt-[96px] phone:scroll-mt-space-4"
    >
      <Divider
        name={system.displayName}
        detail={
          <>
            :{system.port}
            {baseUrl && <> &rarr; {baseUrl}</>}
            {system.clientCertEnv && (
              <span
                className="ml-1.5 inline-flex align-[-1px]"
                role="img"
                title="Presents a client certificate when forwarding"
                aria-label="Presents a client certificate when forwarding"
              >
                <Lock className="size-3" aria-hidden="true" />
              </span>
            )}
          </>
        }
        meta={plural(system.endpoints.length, 'endpoint')}
      />
      {!baseUrl && (
        <Note kind="warning" className="my-space-3">
          Set <code className="font-mono font-semibold">{system.baseUrlEnv}</code> to forward
          passthrough and unmatched requests. Until then they fail.{' '}
          <DocsLink topic="passthrough">How passthrough works</DocsLink>
        </Note>
      )}
      {system.endpoints.length === 0 ? (
        <EmptyState title="No endpoints defined for this system." />
      ) : (
        system.endpoints.map((endpoint) => (
          <Link
            key={endpoint.slug}
            href={`/catalog/${system.slug}/${endpoint.slug}`}
            className="flex flex-wrap items-center gap-x-[10px] gap-y-space-2 border-b border-solid border-rule px-space-2 pt-2 pb-[7px] font-sans text-ui text-ink no-underline hover:bg-chip hover:no-underline"
          >
            <MethodBadge method={endpoint.method} />
            <code className="min-w-0 font-mono text-small [overflow-wrap:anywhere]">{endpoint.path}</code>
            <span className="text-ink-muted">{endpoint.displayName}</span>
            {(endpoint.mockType ?? 'profiled') === 'global' && <Stamp color="blue">global</Stamp>}
            {endpoint.schema && <SchemaBadge />}
            <span className="ml-auto font-sans text-small text-ink-muted">
              default: {endpoint.scenarios.default?.displayName} ·{' '}
              {plural(Object.keys(endpoint.scenarios).length, 'scenario')}
              {' + passthrough'}
              {passthroughAsDefault && ' default'}
            </span>
          </Link>
        ))
      )}
    </section>
  )
}
