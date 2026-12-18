import { Fragment } from 'react'
import { ArrowRight } from 'lucide-react'
import { MethodBadge } from '../../components/MethodBadge'
import { ScenarioChip } from '../../components/ScenarioPicker'
import { scenarioTone } from '../../components/scenario-kind'
import { REAL_SCENARIO } from '../../../lib/scenarios'
import type { ProfileChange } from '../../../lib/profiles/changes'

export interface ProfileChangeLabels {
  endpointLabels: Record<string, string>
  endpointRoutes: Record<string, { method: string; path: string }>
  scenarioLabels: Record<string, string>
  resolverScenarios: string[]
}

const cell =
  'm-0 flex min-w-0 flex-wrap items-center gap-x-space-2 gap-y-1.5 border-b border-solid border-rule pt-[7px] pb-1.5 font-sans text-ui text-ink'

const was = 'text-ink-muted line-through'

/** The labels key ending in `suffix`: admin entries carry an endpoint slug but no system. */
function bySuffix<T>(map: Record<string, T>, suffix: string): T | undefined {
  const key = Object.keys(map).find((k) => k.endsWith(`/${suffix}`))
  return key === undefined ? undefined : map[key]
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
  if (value === undefined) return <span className="text-ink-muted">Not picked</span>
  const steps = Array.isArray(value) ? value : [value]
  const sequence = steps.length > 1
  return (
    <>
      {sequence && <span className="font-mono text-label text-ink-muted">Sequence</span>}
      {steps.map((slug, i) => {
        const resolver = labels.resolverScenarios.some((key) => key.endsWith(`/${endpoint}/${slug}`))
        const kind = slug === REAL_SCENARIO ? 'passthrough' : resolver ? 'resolver' : 'fixture'
        return (
          <ScenarioChip
            key={`${slug}:${i}`}
            kind={kind}
            tone={scenarioTone(slug)}
            picked={!before}
            was={before}
            step={sequence ? i + 1 : undefined}
          >
            {slug === REAL_SCENARIO
              ? 'Passthrough'
              : (bySuffix(labels.scenarioLabels, `${endpoint}/${slug}`) ?? slug)}
          </ScenarioChip>
        )
      })}
    </>
  )
}

function Text({ value, before }: { value: string | undefined; before: boolean }) {
  if (value === undefined) return <span className="text-ink-muted">None</span>
  return <span className={before ? `${was} [overflow-wrap:anywhere]` : '[overflow-wrap:anywhere]'}>{value}</span>
}

function ChangeSubject({ change, labels }: { change: ProfileChange; labels: ProfileChangeLabels }) {
  if (change.field === 'displayName') return <>Display name</>
  if (change.field === 'ttl') return <>Expiry</>
  const endpoint = change.endpoint ?? ''
  const route = bySuffix(labels.endpointRoutes, endpoint)
  return (
    <>
      {route && <MethodBadge method={route.method} />}
      {route && <code className="font-mono text-small text-ink">{route.path}</code>}
      <span className="text-ink-muted">{bySuffix(labels.endpointLabels, endpoint) ?? endpoint}</span>
    </>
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
 * What a profile save changed, ruled like Key-value rows: the subject, then
 * before, arrow, after. A save that created the profile shows only what it was
 * created with: there was no "before" to compare against.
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
    <dl className="m-0 grid grid-cols-[minmax(0,max-content)_minmax(0,1fr)] border-t border-solid border-rule phone:grid-cols-[minmax(0,1fr)]">
      {changes.map((change, i) => (
        <Fragment key={`${change.field}:${change.endpoint ?? ''}:${i}`}>
          <dt className={`${cell} pr-space-6 phone:border-b-0 phone:pt-[7px] phone:pr-0 phone:pb-0`}>
            <ChangeSubject change={change} labels={labels} />
          </dt>
          <dd className={cell}>
            {!created && (
              <>
                <ChangeValue change={change} side="from" labels={labels} />
                <span role="img" aria-label="changed to" className="inline-flex flex-none text-ink-muted">
                  <ArrowRight className="size-icon-small" aria-hidden="true" />
                </span>
              </>
            )}
            <ChangeValue change={change} side="to" labels={labels} />
          </dd>
        </Fragment>
      ))}
    </dl>
  )
}
