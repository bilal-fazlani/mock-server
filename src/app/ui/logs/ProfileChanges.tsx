import type { ReactNode } from 'react'
import { ArrowRight, FileCode, Globe } from 'lucide-react'
import { MethodBadge } from '../../components/MethodBadge'
import type { ProfileChange } from '../../../lib/profiles/changes'

export interface ProfileChangeLabels {
  endpointLabels: Record<string, string>
  endpointRoutes: Record<string, { method: string; path: string }>
  scenarioLabels: Record<string, string>
  resolverScenarios: string[]
}

type Tone = 'default' | 'nonDefault' | 'real'

// The profile page's scenario tones, so a pick reads the same in both places.
function scenarioTone(slug: string): Tone {
  if (slug === 'real') return 'real'
  return slug === 'default' ? 'default' : 'nonDefault'
}

const chipTone: Record<Tone, string> = {
  default: 'border-[var(--success)] bg-[var(--success-tint)]',
  nonDefault: 'border-[var(--warning-border)] bg-[var(--warning-bg)]',
  real: 'border-[#d92d20] bg-[rgba(217,45,32,0.12)]',
}

const dotTone: Record<Tone, string> = {
  default: 'border-[var(--success)]',
  nonDefault: 'border-[var(--warning-text)]',
  real: 'border-[#d92d20]',
}

const iconTone: Record<Tone, string> = {
  default: 'text-[var(--success)]',
  nonDefault: 'text-[var(--warning-text)]',
  real: 'text-[#d92d20]',
}

/** The labels key ending in `suffix`: admin entries carry an endpoint slug but no system. */
function bySuffix<T>(map: Record<string, T>, suffix: string): T | undefined {
  const key = Object.keys(map).find((k) => k.endsWith(`/${suffix}`))
  return key === undefined ? undefined : map[key]
}

/** One scenario as the profile page draws it, read-only. `before` is the pick it replaced. */
function ScenarioChip({
  endpoint,
  slug,
  step,
  before,
  labels,
}: {
  endpoint: string
  slug: string
  step?: number
  before: boolean
  labels: ProfileChangeLabels
}) {
  const tone = scenarioTone(slug)
  const name = slug === 'real' ? 'Passthrough' : (bySuffix(labels.scenarioLabels, `${endpoint}/${slug}`) ?? slug)
  const resolver = labels.resolverScenarios.some((key) => key.endsWith(`/${endpoint}/${slug}`))
  const Icon = slug === 'real' ? Globe : resolver ? FileCode : null
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 ${
        before ? 'border-border bg-card text-muted-foreground' : `${chipTone[tone]} text-foreground`
      }`}
    >
      {step !== undefined && (
        <span className="inline-flex size-[18px] flex-none items-center justify-center rounded-full border border-border bg-background text-[0.68rem] font-[650] text-secondary-foreground">
          {step}
        </span>
      )}
      {Icon ? (
        <Icon className={`size-3.5 flex-none ${before ? '' : iconTone[tone]}`} aria-hidden="true" />
      ) : (
        <span
          aria-hidden="true"
          className={`size-3.5 flex-none rounded-full bg-card ${before ? 'border-2 border-border' : `border-4 ${dotTone[tone]}`}`}
        />
      )}
      <span className={`text-[0.82rem] font-medium ${before ? 'line-through decoration-muted-foreground/60' : ''}`}>
        {name}
      </span>
    </span>
  )
}

function Pick({
  endpoint,
  value,
  before,
  labels,
}: {
  endpoint: string
  value: ProfileChange['from']
  before: boolean
  labels: ProfileChangeLabels
}) {
  if (value === undefined) {
    return <span className="text-[0.8rem] italic text-muted-foreground">Not picked</span>
  }
  const steps = Array.isArray(value) ? value : [value]
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {steps.length > 1 && (
        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
          Sequence
        </span>
      )}
      {steps.map((slug, i) => (
        <ScenarioChip
          key={`${slug}:${i}`}
          endpoint={endpoint}
          slug={slug}
          step={steps.length > 1 ? i + 1 : undefined}
          before={before}
          labels={labels}
        />
      ))}
    </span>
  )
}

function Text({ value, before }: { value: string | undefined; before: boolean }) {
  if (value === undefined) return <span className="text-[0.8rem] italic text-muted-foreground">None</span>
  return (
    <span
      className={`text-[0.85rem] [overflow-wrap:anywhere] ${before ? 'text-muted-foreground line-through decoration-muted-foreground/60' : 'text-foreground'}`}
    >
      {value}
    </span>
  )
}

function ChangeValues({ before, after }: { before: ReactNode; after: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      {before}
      <ArrowRight className="size-3.5 flex-none text-muted-foreground" aria-label="changed to" />
      {after}
    </span>
  )
}

function ChangeSubject({ change, labels }: { change: ProfileChange; labels: ProfileChangeLabels }) {
  if (change.field === 'displayName') return <span className="font-semibold">Display name</span>
  if (change.field === 'ttl') return <span className="font-semibold">Expiry</span>
  const endpoint = change.endpoint ?? ''
  const route = bySuffix(labels.endpointRoutes, endpoint)
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      {route && <MethodBadge method={route.method} />}
      {route && <code className="font-mono text-[0.8rem] text-secondary-foreground">{route.path}</code>}
      <span className="font-semibold">{bySuffix(labels.endpointLabels, endpoint) ?? endpoint}</span>
    </span>
  )
}

/** One side of a change: the value before the save, or after it. */
function ChangeValue({
  change,
  side,
  labels,
}: {
  change: ProfileChange
  side: 'from' | 'to'
  labels: ProfileChangeLabels
}) {
  const value = change[side]
  const before = side === 'from'
  if (change.field === 'scenario') {
    return <Pick endpoint={change.endpoint ?? ''} value={value} before={before} labels={labels} />
  }
  if (change.field === 'ttl') {
    return <Text value={typeof value === 'string' ? `Slides by ${value}` : 'Never expires'} before={before} />
  }
  return <Text value={typeof value === 'string' ? value : undefined} before={before} />
}

/**
 * What a profile save changed, drawn the way the profile page draws a profile.
 * A save that created the profile shows only what it was created with: there
 * was no "before" to compare against.
 */
export function ProfileChanges({
  changes,
  created = false,
  labels,
}: {
  changes: ProfileChange[]
  created?: boolean
  labels: ProfileChangeLabels
}) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {changes.map((change, i) => (
        <li
          key={`${change.field}:${change.endpoint ?? ''}:${i}`}
          className="grid gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5"
        >
          <ChangeSubject change={change} labels={labels} />
          {created ? (
            <ChangeValue change={change} side="to" labels={labels} />
          ) : (
            <ChangeValues
              before={<ChangeValue change={change} side="from" labels={labels} />}
              after={<ChangeValue change={change} side="to" labels={labels} />}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
