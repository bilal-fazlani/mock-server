import Link from 'next/link'
import { Lock } from 'lucide-react'
import type { Catalog, SystemDef } from '../../../lib/catalog/types'
import { MethodBadge } from '../../components/MethodBadge'
import { Page } from '../../components/Page'
import { SchemaBadge } from '../../components/SchemaBadge'
import { Divider } from '../../components/ui/divider'
import { EmptyState } from '../../components/ui/empty-state'
import { Note } from '../../components/ui/note'
import { Stamp } from '../../components/ui/stamp'
import { Tag } from '../../components/ui/tag'
import { cn } from '@/lib/utils'

/** The catalog page address that opens with `slug` selected in the system nav. */
export function catalogSystemHref(slug: string): string {
  return `/catalog?system=${encodeURIComponent(slug)}`
}

const rowLinkClass =
  'border-b border-solid border-rule px-space-2 pt-2 pb-[7px] font-sans text-ui text-ink no-underline hover:bg-chip hover:no-underline'

const selectedRowClass = 'border-b-2 border-red bg-chip pb-1.5 font-semibold'

export function CatalogView({
  catalog,
  env,
  passthroughAsDefault,
  selectedSystem,
}: {
  catalog: Catalog
  env: Record<string, string | undefined>
  passthroughAsDefault: boolean
  /** Slug from `?system=`; a missing or unknown slug selects the first system. */
  selectedSystem?: string
}) {
  const selected =
    catalog.systems.find((system) => system.slug === selectedSystem) ?? catalog.systems[0]
  const endpointTotal = catalog.systems.reduce((n, system) => n + system.endpoints.length, 0)
  return (
    <Page
      tab="Catalog"
      title="Catalog"
      count={
        selected
          ? `${plural(catalog.systems.length, 'system')} · ${plural(endpointTotal, 'endpoint')}`
          : undefined
      }
    >
      {!selected ? (
        <EmptyState title="No endpoints defined in the catalog." />
      ) : (
        <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-space-6 phone:grid-cols-1">
          <SystemNav catalog={catalog} env={env} selected={selected} />
          <SystemEndpoints
            system={selected}
            baseUrl={env[selected.baseUrlEnv]}
            passthroughAsDefault={passthroughAsDefault}
          />
        </div>
      )}
    </Page>
  )
}

function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

function SystemNav({
  catalog,
  env,
  selected,
}: {
  catalog: Catalog
  env: Record<string, string | undefined>
  selected: SystemDef
}) {
  return (
    <nav aria-label="Systems" className="min-w-0">
      <Divider name="Systems" meta="Port" />
      {catalog.systems.map((system) => {
        const isSelected = system.slug === selected.slug
        const baseUrl = env[system.baseUrlEnv]
        return (
          <Link
            key={system.slug}
            href={catalogSystemHref(system.slug)}
            aria-current={isSelected ? 'page' : undefined}
            className={cn(
              rowLinkClass,
              'grid grid-cols-[minmax(0,1fr)_auto] gap-x-[10px] gap-y-0.5',
              isSelected && selectedRowClass,
            )}
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{system.displayName}</span>
            <code className="font-mono text-small">:{system.port}</code>
            {baseUrl ? (
              <span className="col-span-2 flex min-w-0 items-center gap-1.5 font-mono text-[12px] leading-(--line) font-normal text-ink-muted">
                <code className="min-w-0 [overflow-wrap:anywhere]">&rarr; {baseUrl}</code>
                {system.clientCertEnv && (
                  <span
                    className="inline-flex flex-none"
                    role="img"
                    title="Presents a client certificate when forwarding"
                    aria-label="Presents a client certificate when forwarding"
                  >
                    <Lock className="size-3" aria-hidden="true" />
                  </span>
                )}
              </span>
            ) : (
              <Tag tone="alert" problem className="col-span-2 justify-self-start">
                base URL not set
              </Tag>
            )}
          </Link>
        )
      })}
    </nav>
  )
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
    <section aria-label={`${system.displayName} endpoints`} className="min-w-0">
      <Divider name={system.displayName} meta={plural(system.endpoints.length, 'endpoint')} />
      {!baseUrl && (
        <Note kind="warning" className="my-space-3">
          Set <code className="font-mono font-semibold">{system.baseUrlEnv}</code> to forward
          passthrough and unmatched requests. Until then they fail.
        </Note>
      )}
      {system.endpoints.length === 0 ? (
        <EmptyState title="No endpoints defined for this system." />
      ) : (
        system.endpoints.map((endpoint) => (
          <Link
            key={endpoint.slug}
            href={`/catalog/${system.slug}/${endpoint.slug}`}
            className={cn(rowLinkClass, 'flex flex-wrap items-center gap-x-[10px] gap-y-space-2')}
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
