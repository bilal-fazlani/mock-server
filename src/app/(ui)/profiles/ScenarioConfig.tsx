'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { Check, ChevronsUpDown, GripVertical, Plus, Repeat, X } from 'lucide-react'
import type { ScenarioSelection } from '../../../lib/profiles/store'
import {
  involvesResolver,
  scenarioOptionsWithDangling,
  type ScenarioOption,
} from '../../../lib/scenarios'
import { cn } from '@/lib/utils'
import { EndpointBlock, EndpointBlockFoot } from '../../components/EndpointBlock'
import { ResetButton } from '../../components/ResetButton'
import { ScenarioDisclosure } from '../../components/ScenarioDisclosure'
import {
  choiceBase,
  choicePicked,
  PassthroughUnsetIcon,
  ScenarioPicker,
  ScenarioSlot,
  staleChipClass,
  StaleSlug,
} from '../../components/ScenarioPicker'
import { passthroughLast, scenarioTone, unsetPassthroughSettings } from '../../components/scenario-kind'
import { Button } from '../../components/ui/button'
import { menuListClass } from '../../components/ui/menu-list'
import { InlineAlert } from '../../components/ui/note'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs'
import { Tag } from '../../components/ui/tag'
import { inlineCodeClass } from './inline-code'

type Mode = 'single' | 'sequence'

export function ScenarioConfig({
  system,
  endpointSlug,
  endpointDisplayName,
  id,
  method,
  path,
  schema = false,
  className,
  scenarios,
  selection,
  fallback,
  servedCount,
  resetAction,
  resetDynamicAction,
}: {
  /** System slug — the disclosure needs it to build catalog URLs. */
  system: string
  endpointSlug: string
  /** Human-readable endpoint name, for the disclosure's catalog link. */
  endpointDisplayName: string
  id?: string
  method: string
  path: string
  schema?: boolean
  className?: string
  scenarios: Record<string, ScenarioOption>
  selection: ScenarioSelection | undefined
  fallback: string
  /** Calls served against the saved sequence, when the endpoint has one. */
  servedCount?: number
  /** Server action for the reset-progress button; omitted for new profiles. */
  resetAction?: (formData: FormData) => Promise<void>
  /** Server action for the reset-dynamic-history button; omitted for new profiles. */
  resetDynamicAction?: (formData: FormData) => Promise<void>
}) {
  const { options, unavailable } = scenarioOptionsWithDangling(scenarios, selection)
  const savedSteps = Array.isArray(selection) ? selection : null
  const [mode, setMode] = useState<Mode>(savedSteps ? 'sequence' : 'single')
  const [steps, setSteps] = useState<string[]>(savedSteps ?? [])
  const [singleValue, setSingleValue] = useState(
    typeof selection === 'string' ? selection : fallback,
  )
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const rowRefs = useRef<Array<HTMLLIElement | null>>([])
  const gripRefs = useRef<Array<HTMLSpanElement | null>>([])

  const switchToSequence = () => {
    if (steps.length === 0) setSteps([singleValue])
    setMode('sequence')
  }

  const setStep = (index: number, value: string) =>
    setSteps(steps.map((s, i) => (i === index ? value : s)))
  const moveStep = (from: number, to: number) => {
    const next = [...steps]
    const [step] = next.splice(from, 1)
    next.splice(to, 0, step)
    setSteps(next)
  }
  const moveStepWithKeyboard = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= steps.length) return
    moveStep(index, target)
    requestAnimationFrame(() => gripRefs.current[target]?.focus())
  }
  const removeStep = (index: number) => setSteps(steps.filter((_, i) => i !== index))
  const addStep = () => setSteps([...steps, steps[steps.length - 1] ?? fallback])

  const dirty = savedSteps === null || JSON.stringify(steps) !== JSON.stringify(savedSteps)
  const served = !dirty && servedCount ? servedCount : 0
  const nextIndex = Math.min(served, steps.length - 1)

  const showResolverReset = involvesResolver(options, mode === 'single' ? singleValue : steps)

  return (
    <Tabs
      asChild
      value={mode}
      activationMode="manual"
      onValueChange={(value) => (value === 'sequence' ? switchToSequence() : setMode('single'))}
    >
      <EndpointBlock
        id={id}
        method={method}
        path={path}
        name={endpointDisplayName}
        schema={schema}
        stale={unavailable.length > 0}
        className={className}
        end={
          <TabsList aria-label="Scenario mode" className="ml-auto">
            <TabsTrigger value="single">Single</TabsTrigger>
            <TabsTrigger value="sequence">Sequence</TabsTrigger>
          </TabsList>
        }
      >
        {unavailable.length > 0 && <StaleLine slugs={unavailable} />}
        <TabsContent value="single">
          <ScenarioPicker
            system={system}
            endpointSlug={endpointSlug}
            endpointDisplayName={endpointDisplayName}
            scenarios={options}
            selected={singleValue}
            unavailable={unavailable}
            onPick={setSingleValue}
          />
        </TabsContent>
        <TabsContent value="sequence">
          <ol
            className="m-0 grid list-none gap-space-2 p-0"
            // Accept the drop anywhere in the sequence area (including the gaps
            // between rows) so the browser never plays its "snap back to
            // origin" animation when the pointer is released.
            onDragOver={(e) => {
              if (dragIndex === null) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
            }}
            onDrop={(e) => {
              if (dragIndex === null) return
              e.preventDefault()
              setDragIndex(null)
            }}
          >
            {steps.map((step, index) => {
              const isLast = index === steps.length - 1
              const isServed = served > 0 && index < served && !(isLast && served >= steps.length)
              const isNext = served > 0 && index === nextIndex
              return (
                <li
                  key={index}
                  ref={(el) => {
                    rowRefs.current[index] = el
                  }}
                  data-served={isServed || undefined}
                  data-next={isNext || undefined}
                  className={cn('flex min-w-0 flex-wrap items-center gap-space-2', dragIndex === index && 'opacity-45')}
                  onDragOver={(e) => {
                    if (dragIndex === null || dragIndex === index) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    moveStep(dragIndex, index)
                    setDragIndex(index)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragIndex(null)
                  }}
                >
                  <span
                    ref={(el) => {
                      gripRefs.current[index] = el
                    }}
                    className="tap-target inline-flex cursor-grab touch-none items-center text-ink-muted hover:text-ink active:cursor-grabbing"
                    role="button"
                    tabIndex={0}
                    draggable
                    aria-label={`Reorder step ${index + 1} — drag, or press the arrow keys`}
                    onDragStart={(e) => {
                      setDragIndex(index)
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', String(index))
                      const row = rowRefs.current[index]
                      if (row) e.dataTransfer.setDragImage(row, 24, 18)
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        moveStepWithKeyboard(index, -1)
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        moveStepWithKeyboard(index, 1)
                      }
                    }}
                  >
                    <GripVertical className="size-icon-small" aria-hidden="true" />
                  </span>
                  <span
                    className={cn(
                      'grid size-[22px] flex-none place-content-center rounded-[50%] border border-solid font-mono text-[11px] leading-none font-semibold',
                      isServed ? 'border-chip bg-chip text-ink' : 'border-rule text-ink-muted',
                    )}
                    title={isServed ? 'Served' : undefined}
                  >
                    {isServed ? (
                      <Check className="size-icon-small" aria-label={`Step ${index + 1}, served`} role="img" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <ScenarioSelect
                    system={system}
                    endpointSlug={endpointSlug}
                    endpointDisplayName={endpointDisplayName}
                    value={step}
                    scenarios={options}
                    unavailable={unavailable}
                    onChange={(value) => setStep(index, value)}
                    ariaLabel={`Scenario for step ${index + 1}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeStep(index)}
                    disabled={steps.length === 1}
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <X aria-hidden="true" />
                  </Button>
                  {(isNext || isLast) && (
                    <span className="flex items-center gap-space-2 phone:basis-full phone:pl-[52px]">
                      {isNext && <Tag tone="info">next</Tag>}
                      {isLast && (
                        <span className="inline-flex items-center gap-space-1 text-small text-ink-muted">
                          <Repeat className="size-icon-small" aria-hidden="true" />
                          repeats for every further call
                        </span>
                      )}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
          <input type="hidden" name={`scenarioSequence:${endpointSlug}`} value={JSON.stringify(steps)} />
        </TabsContent>
        <EndpointBlockFoot
          catalogHref={`/catalog/${system}/${endpointSlug}`}
          start={
            mode === 'sequence' && (
              <Button type="button" size="sm" onClick={addStep}>
                <Plus aria-hidden="true" />
                Add step
              </Button>
            )
          }
          end={
            <>
              {mode === 'sequence' && served > 0 && (
                <>
                  <span className="text-small text-ink-muted">
                    {served} {served === 1 ? 'call' : 'calls'} served
                  </span>
                  {resetAction && <ResetButton formAction={resetAction}>Reset progress</ResetButton>}
                </>
              )}
              {mode === 'sequence' && dirty && savedSteps !== null && (servedCount ?? 0) > 0 && (
                <span className="text-small text-ink-muted">progress restarts after save</span>
              )}
              {showResolverReset && resetDynamicAction && (
                <ResetButton formAction={resetDynamicAction}>Reset resolver history</ResetButton>
              )}
            </>
          }
        />
      </EndpointBlock>
    </Tabs>
  )
}

/** The line above the picker naming the saved picks the catalog no longer has. */
export function StaleLine({ slugs, className }: { slugs: string[]; className?: string }) {
  return (
    <InlineAlert className={className}>
      {slugs.length === 1 ? 'The saved pick ' : 'The saved picks '}
      {slugs.map((slug, index) => (
        <Fragment key={slug}>
          {index > 0 && (index === slugs.length - 1 ? ' and ' : ', ')}
          <code className={inlineCodeClass}>{slug}</code>
        </Fragment>
      ))}
      {slugs.length === 1 ? ' is' : ' are'} no longer in the catalog. Pick a scenario and save.
    </InlineAlert>
  )
}

/**
 * One row of the step dropdown. Nothing in the popup is interactive beyond
 * picking the option, so the summary is an always-visible second line rather
 * than something you have to hover for.
 */
export function ScenarioOptionRow({
  slug,
  option,
  selected,
  onSelect,
  optionRef,
}: {
  slug: string
  option: ScenarioOption
  selected: boolean
  onSelect: () => void
  optionRef?: React.Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={optionRef}
      type="button"
      role="option"
      aria-selected={selected}
      data-tone={scenarioTone(slug, option)}
      className="flex w-full cursor-pointer items-start gap-space-2 rounded-[2px] border-0 bg-transparent px-2 py-1.5 text-left font-sans text-ui text-ink outline-offset-[-2px] hover:bg-chip focus-visible:bg-chip aria-selected:font-semibold"
      onClick={onSelect}
    >
      <span className="mt-[3px] inline-flex text-ink-muted">
        <ScenarioSlot kind={option.kind} picked={selected} />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="min-w-0 [overflow-wrap:anywhere]">{option.displayName}</span>
        {option.summary && (
          <span className="text-small font-normal text-ink-muted [overflow-wrap:anywhere]">
            {option.summary}
          </span>
        )}
      </span>
      {selected && <Check className="mt-[3px] ml-auto size-icon-small flex-none text-ink-muted" aria-hidden="true" />}
    </button>
  )
}

// Native <select> can't render two-line, color-coded options, so steps use a
// custom listbox styled like the single-mode scenario cards.
function ScenarioSelect({
  system,
  endpointSlug,
  endpointDisplayName,
  value,
  scenarios,
  unavailable,
  onChange,
  ariaLabel,
}: {
  system: string
  endpointSlug: string
  endpointDisplayName: string
  value: string
  scenarios: Record<string, ScenarioOption>
  /** Saved-but-undeclared slugs — no catalog entry, so nothing to disclose. */
  unavailable?: string[]
  onChange: (value: string) => void
  ariaLabel: string
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selectedRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (open) selectedRef.current?.focus()
  }, [open])

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  const moveFocus = (delta: number) => {
    const options = wrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')
    if (!options || options.length === 0) return
    const current = [...options].indexOf(document.activeElement as HTMLButtonElement)
    const next = current === -1 ? 0 : Math.min(Math.max(current + delta, 0), options.length - 1)
    options[next].focus()
  }

  const option = scenarios[value]
  const tone = scenarioTone(value, option)
  const stale = unavailable?.includes(value) ?? false
  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      data-tone={stale ? undefined : tone}
      data-stale={stale || undefined}
      title={stale ? 'No longer in the catalog' : undefined}
      className={cn(
        choiceBase,
        'w-full min-w-[240px] phone:min-w-0',
        stale ? cn(staleChipClass, 'cursor-pointer') : cn(choicePicked[tone], 'font-semibold text-tab-ink hover:text-tab-ink'),
      )}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-label={ariaLabel}
      onClick={() => setOpen(!open)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          setOpen(true)
        }
      }}
    >
      <ScenarioSlot kind={stale ? 'fixture' : (option?.kind ?? 'fixture')} picked />
      {stale ? (
        <StaleSlug slug={value} />
      ) : (
        <span className="min-w-0 [overflow-wrap:anywhere]">{option?.displayName ?? value}</span>
      )}
      <PassthroughUnsetIcon unset={option && !stale ? unsetPassthroughSettings(option) : []} />
      <ChevronsUpDown className="ml-auto size-icon-small flex-none" aria-hidden="true" />
    </button>
  )
  return (
    <div ref={wrapRef} className="relative min-w-0 phone:flex-1">
      {/*
        A dangling step points at a slug the catalog no longer declares, so its
        view route 404s — wrapping it would offer a "View full response" that can
        only fail. Leave it bare, exactly as single mode leaves dangling chips.
      */}
      {stale ? (
        trigger
      ) : (
        <ScenarioDisclosure
          system={system}
          endpointSlug={endpointSlug}
          endpointDisplayName={endpointDisplayName}
          slug={value}
          option={option ?? { displayName: value, kind: 'fixture' }}
          suppressed={open}
        >
          {trigger}
        </ScenarioDisclosure>
      )}
      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={cn(menuListClass, 'absolute top-[calc(100%+6px)] left-0 flex max-h-80 w-max min-w-full max-w-[410px] flex-col gap-0.5 phone:w-full')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              close(true)
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              moveFocus(1)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              moveFocus(-1)
            } else if (e.key === 'Tab') {
              close(false)
            }
          }}
        >
          {passthroughLast(scenarios)
            .filter(([key]) => !unavailable?.includes(key))
            .map(([key, option]) => {
            const selected = key === value
            return (
              <ScenarioOptionRow
                key={key}
                slug={key}
                option={option}
                selected={selected}
                optionRef={selected ? selectedRef : undefined}
                onSelect={() => {
                  onChange(key)
                  close(true)
                }}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
