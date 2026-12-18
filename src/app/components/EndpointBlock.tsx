import Link from 'next/link'
import { SquareArrowOutUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MethodBadge } from './MethodBadge'
import { SchemaBadge } from './SchemaBadge'
import { Stamp } from './ui/stamp'
import { Tag } from './ui/tag'

export const quietLinkClass =
  'tap-target inline-flex items-center gap-space-1 font-mono text-[12px] leading-none font-medium text-ink-muted no-underline hover:text-ink hover:underline hover:decoration-1'

/**
 * One endpoint on a profile or on the global mocks page: its title line, then
 * whatever picks its scenario. Blocks lie on the page card, ruled apart.
 */
export function EndpointBlock({
  method,
  path,
  name,
  global = false,
  schema = false,
  stale = false,
  live = false,
  landing = false,
  end,
  className,
  children,
  ...props
}: React.ComponentProps<'section'> & {
  /** What sets the whole block, at the far end of its title line. */
  end?: React.ReactNode
  /** A saved pick the catalog no longer has. */
  stale?: boolean
  /** Picked Passthrough, where the title line carries the stamp rather than the picker. */
  live?: boolean
  /** The user just picked Passthrough, so the `live` stamp comes down. */
  landing?: boolean
  method: string
  path: string
  name: string
  global?: boolean
  schema?: boolean
}) {
  return (
    <section
      {...props}
      data-slot="endpoint-block"
      className={cn(
        'grid min-w-0 scroll-mt-[96px] gap-space-3 border-b border-solid border-rule py-space-4 last:border-b-0 last:pb-0',
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-space-3 gap-y-space-2">
        <h3 className="m-0 flex max-w-full min-w-0 grow flex-wrap items-center gap-x-[10px] gap-y-space-2 font-mono text-block-title">
          <MethodBadge method={method} />
          <span className="min-w-0 font-mono text-[13px] leading-[17px] font-normal tracking-normal [overflow-wrap:anywhere]">
            {path}
          </span>
          <span className="min-w-0 font-sans text-ui leading-[17px] font-normal tracking-normal text-ink-muted">
            {name}
          </span>
          {global && <Stamp color="blue">global</Stamp>}
          {schema && <SchemaBadge />}
          {live && <Stamp landing={landing}>live</Stamp>}
          {stale && (
            <Tag tone="alert" problem>
              stale
            </Tag>
          )}
        </h3>
        {end}
      </div>
      {children}
    </section>
  )
}

/**
 * The block's foot: `start` on the left (Add step), then `end` (the endpoint's
 * state and its resets) and the quiet catalog link together at the far end.
 */
export function EndpointBlockFoot({
  catalogHref,
  start,
  end,
}: {
  catalogHref: string
  start?: React.ReactNode
  end?: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-space-3 gap-y-space-2">
      {start}
      <div className="ml-auto flex min-w-0 flex-wrap items-center gap-x-space-3 gap-y-space-2">
        {end}
        <Link href={catalogHref} className={quietLinkClass}>
          <SquareArrowOutUpRight className="size-icon-small" aria-hidden="true" />
          View in catalog
        </Link>
      </div>
    </div>
  )
}
