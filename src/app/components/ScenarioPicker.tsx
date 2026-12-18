'use client'

import { useState, type ReactNode } from 'react'
import { FileCode, Globe, TriangleAlert } from 'lucide-react'
import type { ScenarioOption } from '../../lib/scenarios'
import { cn } from '@/lib/utils'
import { ScenarioDisclosure } from './ScenarioDisclosure'
import { passthroughLast, scenarioTone, unsetPassthroughSettings, type ScenarioTone } from './scenario-kind'
import { Stamp } from './ui/stamp'

export const choiceBase =
  'group/choice relative inline-flex min-h-control max-w-full cursor-pointer select-none items-center gap-space-2 rounded-card border border-solid border-edge bg-card py-[7px] pr-space-3 pl-[10px] text-left font-sans text-ui text-ink-muted hover:text-ink'

export const choicePicked: Record<ScenarioTone, string> = {
  default: 'bg-tab-tip',
  changed: 'bg-manila',
  live: 'bg-tab-warn',
}

const choiceCheckedTone: Record<ScenarioTone, string> = {
  default: 'has-[:checked]:bg-tab-tip',
  changed: 'has-[:checked]:bg-manila',
  live: 'has-[:checked]:bg-tab-warn',
}

/**
 * The slot before a scenario's name: a punched hole for a fixture, filled once
 * picked; the file-code icon for a resolver; the globe for Passthrough.
 */
export function ScenarioSlot({
  kind,
  picked,
  small = false,
}: {
  kind: ScenarioOption['kind']
  picked?: boolean
  small?: boolean
}) {
  if (kind === 'fixture') {
    return (
      <span
        aria-hidden="true"
        data-slot="choice-hole"
        className={cn(
          'grid flex-none place-content-center rounded-[50%] border border-solid border-current',
          small ? 'size-3' : 'size-[14px]',
        )}
      >
        <span
          className={cn(
            'size-[6px] rounded-[50%] bg-current',
            picked ? 'block' : 'hidden group-has-[:checked]/choice:block',
          )}
        />
      </span>
    )
  }
  const Icon = kind === 'resolver' ? FileCode : Globe
  const label = kind === 'resolver' ? 'Resolved by code at request time' : 'Forwards to the live upstream'
  return <Icon className="size-icon-small flex-none" aria-label={label} role="img" />
}

/**
 * A scenario shown, not offered: the picker's chip at 28px, not clickable. A
 * picked chip carries its state colour; one that was replaced is crossed out.
 * A sequence step shows its number in place of a fixture's hole, and beside
 * a resolver's or Passthrough's icon.
 */
export function ScenarioChip({
  kind,
  tone,
  picked = false,
  was = false,
  step,
  children,
}: {
  kind: ScenarioOption['kind']
  tone: ScenarioTone
  picked?: boolean
  was?: boolean
  step?: number
  children: ReactNode
}) {
  return (
    <span
      data-slot="scenario-chip"
      data-tone={tone}
      data-picked={picked || undefined}
      data-was={was || undefined}
      className={cn(
        'inline-flex min-h-control-small max-w-full items-center gap-1.5 rounded-card border border-solid border-edge bg-card py-[3px] pr-space-2 pl-1.5 font-sans text-small text-ink-muted',
        picked && ['font-semibold text-tab-ink', choicePicked[tone]],
      )}
    >
      {step !== undefined && (
        <span className="-ml-0.5 grid size-[18px] flex-none place-content-center rounded-[50%] border border-solid border-current font-mono text-[10px] leading-none font-semibold">
          {step}
        </span>
      )}
      {(step === undefined || kind !== 'fixture') && <ScenarioSlot kind={kind} picked={picked} small />}
      <span className={cn('min-w-0 [overflow-wrap:anywhere]', was && 'line-through')}>{children}</span>
    </span>
  )
}

export function PassthroughUnsetIcon({ unset }: { unset: string[] }) {
  if (unset.length === 0) return null
  return (
    <TriangleAlert
      className="size-icon-small flex-none"
      aria-label={`${unset.join(', ')} ${unset.length > 1 ? 'are' : 'is'} not set`}
      role="img"
    />
  )
}

export const staleChipClass = 'cursor-default border-dashed bg-card text-ink hover:text-ink'

/** A slug the catalog no longer declares, drawn struck through in mono. */
export function StaleSlug({ slug }: { slug: string }) {
  return <s className="min-w-0 font-mono text-[13px] leading-5 [overflow-wrap:anywhere]">{slug}</s>
}

/**
 * A saved pick the catalog no longer has: first in the group, never choosable.
 * Its disabled radio stays checked, so the hole stays filled, until another
 * scenario is picked; then it fades to `ink-muted` and stays until the save.
 */
function StaleChip({
  name,
  slug,
  checked,
  released,
}: {
  name: string
  slug: string
  checked: boolean
  released: boolean
}) {
  return (
    <label
      data-stale
      data-released={released || undefined}
      title="No longer in the catalog"
      className={cn(choiceBase, staleChipClass, released && 'text-ink-muted hover:text-ink-muted')}
    >
      <input
        type="radio"
        name={name}
        value={slug}
        defaultChecked={checked}
        disabled
        className="pointer-events-none absolute opacity-0"
      />
      <ScenarioSlot kind="fixture" />
      <StaleSlug slug={slug} />
    </label>
  )
}

export function ScenarioPicker({
  system,
  endpointSlug,
  endpointDisplayName,
  fieldName,
  scenarios,
  selected,
  unavailable,
  onPick,
  liveStamp = true,
}: {
  system: string
  endpointSlug: string
  endpointDisplayName: string
  fieldName?: string
  scenarios: Record<string, ScenarioOption>
  selected: string
  unavailable?: string[]
  onPick?: (value: string) => void
  /** Off where the block's title line carries the stamp instead. */
  liveStamp?: boolean
}) {
  const name = fieldName ?? `scenario:${endpointSlug}`
  const [picked, setPicked] = useState(selected)
  const [touched, setTouched] = useState(false)
  const isUnavailable = (key: string) => unavailable?.includes(key) ?? false
  const live = liveStamp && scenarioTone(picked, scenarios[picked]) === 'live' && !isUnavailable(picked)

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-space-3">
      <div
        role="radiogroup"
        aria-label={`Scenario for ${endpointDisplayName}`}
        className="flex min-w-0 flex-wrap gap-space-2"
        onChange={(e) => {
          const target = e.target as HTMLInputElement
          if (target?.name !== name) return
          setPicked(target.value)
          setTouched(true)
          onPick?.(target.value)
        }}
      >
        {unavailable
          ?.filter((key) => key in scenarios)
          .map((key) => (
            <StaleChip
              key={key}
              name={name}
              slug={key}
              checked={key === selected}
              released={key !== picked}
            />
          ))}
        {passthroughLast(scenarios)
          .filter(([key]) => !isUnavailable(key))
          .map(([key, option]) => {
            const tone = scenarioTone(key, option)
            return (
              <ScenarioDisclosure
                key={key}
                system={system}
                endpointSlug={endpointSlug}
                endpointDisplayName={endpointDisplayName}
                slug={key}
                option={option}
              >
                <label
                  data-tone={tone}
                  className={cn(
                    choiceBase,
                    'has-[:checked]:font-semibold has-[:checked]:text-tab-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link has-[:focus-visible]:outline-solid',
                    choiceCheckedTone[tone],
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    value={key}
                    defaultChecked={key === selected}
                    className="pointer-events-none absolute opacity-0"
                  />
                  <ScenarioSlot kind={option.kind} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{option.displayName}</span>
                  <PassthroughUnsetIcon unset={unsetPassthroughSettings(option)} />
                </label>
              </ScenarioDisclosure>
            )
          })}
      </div>
      {live && <Stamp landing={touched}>live</Stamp>}
    </div>
  )
}
