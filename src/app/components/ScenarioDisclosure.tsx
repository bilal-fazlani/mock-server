'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FileCode, Globe, SquareArrowOutUpRight } from 'lucide-react'
import type { ScenarioOption } from '../../lib/scenarios'
import type { ScenarioView } from '../(ui)/catalog/scenario-view'
import { ScenarioContent, ScenarioContentSkeleton } from './ScenarioContent'
import { quietLinkClass } from './EndpointBlock'
import { StatusPill } from './StatusPill'
import { Dialog, DialogBody, DialogContent } from './ui/dialog'
import { HoverCard, HoverCardContent, HoverCardTrigger } from './ui/hover-card'
import { InlineAlert } from './ui/note'
import { Stamp } from './ui/stamp'
import { unsetPassthroughSettings } from './scenario-kind'

// Views are immutable for the life of the page (catalog reloads restart the
// server), so cache per scenario and dedupe concurrent opens. Failed fetches
// are evicted so Retry actually retries.
const viewCache = new Map<string, Promise<ScenarioView>>()

function fetchView(system: string, endpointSlug: string, slug: string): Promise<ScenarioView> {
  const key = `${system}/${endpointSlug}/${slug}`
  let pending = viewCache.get(key)
  if (!pending) {
    pending = fetch(
      `/api/catalog/${encodeURIComponent(system)}/${encodeURIComponent(endpointSlug)}/scenarios/${encodeURIComponent(slug)}`,
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`http_${res.status}`))))
      .then((data: { view: ScenarioView }) => data.view)
    viewCache.set(key, pending)
    pending.catch(() => viewCache.delete(key))
  }
  return pending
}

const inlineCode = 'font-mono text-[0.9em] text-ink-muted'

export function ScenarioHoverCardBody({
  option,
  catalogHref,
  onViewResponse,
}: {
  option: ScenarioOption
  catalogHref: string
  onViewResponse?: () => void
}) {
  const passthrough = option.kind === 'passthrough'
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-space-2 font-mono text-block-title">
        {option.kind === 'resolver' && <FileCode className="size-icon-small flex-none" aria-hidden="true" />}
        {passthrough && <Globe className="size-icon-small flex-none" aria-hidden="true" />}
        <span className="[overflow-wrap:anywhere]">{option.displayName}</span>
        <StatusPill value={option.status ?? null} />
        {passthrough && <Stamp>live</Stamp>}
      </div>
      {!passthrough && option.summary && (
        <p data-slot="scenario-summary" className="m-0 text-ink-muted [overflow-wrap:anywhere]">
          {option.summary}
        </p>
      )}
      {passthrough && option.url && (
        <p className="m-0 font-mono [overflow-wrap:anywhere]">&rarr; {option.url}</p>
      )}
      {unsetPassthroughSettings(option).map((name) => (
        <InlineAlert key={name}>
          <code className={inlineCode}>{name}</code> is not set. Requests will fail.
        </InlineAlert>
      ))}
      {!passthrough && onViewResponse && (
        <a
          href={catalogHref}
          className="justify-self-start text-link underline hover:decoration-2"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
            e.preventDefault()
            onViewResponse()
          }}
        >
          {option.kind === 'resolver' ? 'View resolver code →' : 'View full response →'}
        </a>
      )}
    </>
  )
}

type ModalState =
  | { kind: 'loading' }
  | { kind: 'error'; retry: () => void }
  | { kind: 'ready'; view: ScenarioView }

export function ScenarioResponseTitle({ option }: { option: ScenarioOption }) {
  return (
    <>
      {option.displayName}
      <StatusPill value={option.status ?? null} />
    </>
  )
}

export function ScenarioResponseModalBody({
  state,
  option,
  catalogHref,
  endpointDisplayName,
  slug,
}: {
  state: ModalState
  option: ScenarioOption
  catalogHref: string
  endpointDisplayName: string
  slug?: string
}) {
  return (
    <DialogBody>
      {option.summary && (
        <p className="m-0 text-small text-ink-muted [overflow-wrap:anywhere]">{option.summary}</p>
      )}
      {state.kind === 'loading' && (
        <ScenarioContentSkeleton fileName={slug ? `${slug}.${option.kind === 'resolver' ? 'mjs' : 'json'}` : undefined} />
      )}
      {state.kind === 'error' && (
        <InlineAlert>
          Could not load the response.{' '}
          <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-link underline" onClick={state.retry}>
            Retry
          </button>
        </InlineAlert>
      )}
      {state.kind === 'ready' && <ScenarioContent scenario={state.view} typed />}
      <Link
        href={catalogHref}
        className={`${quietLinkClass} justify-self-start`}
      >
        <SquareArrowOutUpRight className="size-icon-small" aria-hidden="true" />
        Open {endpointDisplayName} in the catalog
      </Link>
    </DialogBody>
  )
}

export function ScenarioDisclosure({
  system,
  endpointSlug,
  endpointDisplayName,
  slug,
  option,
  suppressed = false,
  initialView,
  children,
}: {
  system: string
  endpointSlug: string
  endpointDisplayName: string
  slug: string
  option: ScenarioOption
  suppressed?: boolean
  initialView?: ScenarioView
  children: React.ReactElement
}) {
  const [hoverOpen, setHoverOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [view, setView] = useState<ScenarioView | null>(initialView ?? null)
  const [failed, setFailed] = useState(false)

  // Radix only calls `onOpenChange` when the controlled value actually changes.
  // While suppressed the rendered `open` is already false, so the pointer-leave
  // that would normally clear `hoverOpen` never reaches us — and the card would
  // pop back open the moment suppression lifts (hover a step, open the dropdown,
  // pick an option: the card reappears with the pointer nowhere near it). Drop
  // the stale intent as suppression turns on, using React's documented
  // adjust-state-on-prop-change pattern rather than an effect.
  const [wasSuppressed, setWasSuppressed] = useState(suppressed)
  if (suppressed !== wasSuppressed) {
    setWasSuppressed(suppressed)
    if (suppressed) setHoverOpen(false)
  }

  // Fetch the prepared view the first time the dialog opens (LogRow pattern).
  useEffect(() => {
    if (!dialogOpen || view || failed) return
    let cancelled = false
    fetchView(system, endpointSlug, slug)
      .then((v) => {
        if (!cancelled) setView(v)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [dialogOpen, view, failed, system, endpointSlug, slug])

  const state: ModalState = view
    ? { kind: 'ready', view }
    : failed
      ? { kind: 'error', retry: () => setFailed(false) }
      : { kind: 'loading' }

  return (
    <>
      <HoverCard open={hoverOpen && !suppressed} onOpenChange={setHoverOpen}>
        <HoverCardTrigger asChild>{children}</HoverCardTrigger>
        <HoverCardContent>
          <ScenarioHoverCardBody
            option={option}
            catalogHref={`/catalog/${system}/${endpointSlug}`}
            onViewResponse={
              option.kind === 'passthrough'
                ? undefined
                : () => {
                    setHoverOpen(false)
                    setDialogOpen(true)
                  }
            }
          />
        </HoverCardContent>
      </HoverCard>
      {option.kind !== 'passthrough' && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent
            aria-describedby={undefined}
            tab="scenario"
            size="code"
            title={<ScenarioResponseTitle option={option} />}
          >
            <ScenarioResponseModalBody
              state={state}
              option={option}
              catalogHref={`/catalog/${system}/${endpointSlug}`}
              endpointDisplayName={endpointDisplayName}
              slug={slug}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
