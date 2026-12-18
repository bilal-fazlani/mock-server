'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FileCode, Globe } from 'lucide-react'
import { ScenarioContent, parseFixtureJson } from '../../components/ScenarioContent'
import { StatusPill } from '../../components/StatusPill'
import { Button } from '../../components/ui/button'
import { EmptyState } from '../../components/ui/empty-state'
import { Stamp } from '../../components/ui/stamp'
import { Count, Tag } from '../../components/ui/tag'
import type { ScenarioView } from './scenario-view'

export function EndpointScenarios({
  scenarios,
  showBaseUrl = true,
}: {
  scenarios: ScenarioView[]
  /** Whether Passthrough's title names where it forwards to. */
  showBaseUrl?: boolean
}) {
  const scenarioKeys = useMemo(() => scenarios.map((scenario) => scenario.slug), [scenarios])
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(
    () => new Set(scenarios.filter((scenario) => scenario.kind === 'passthrough').map((s) => s.slug)),
  )

  function toggleScenario(key: string) {
    setCollapsedKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const declared = scenarios.filter((scenario) => scenario.kind !== 'passthrough').length
  const hasPassthrough = declared < scenarios.length

  return (
    <section aria-labelledby="endpoint-scenarios">
      <h2
        id="endpoint-scenarios"
        className="mt-space-6 mb-space-3 flex flex-wrap items-baseline gap-space-2 font-mono text-section"
      >
        Scenarios
        <Count>
          {declared}
          {hasPassthrough && ' + passthrough'}
        </Count>
        {scenarios.length > 0 && (
          <span className="ml-auto flex items-center gap-space-2 tracking-normal">
            <Button size="sm" onClick={() => setCollapsedKeys(new Set())}>
              Expand all
            </Button>
            <Button size="sm" onClick={() => setCollapsedKeys(new Set(scenarioKeys))}>
              Collapse all
            </Button>
          </span>
        )}
      </h2>

      {scenarios.length === 0 ? (
        <EmptyState title="No scenarios declared." />
      ) : (
        <div className="-mt-space-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,640px),1fr))] gap-x-space-6">
          {scenarios.map((scenario, index) => {
            const isOpen = !collapsedKeys.has(scenario.slug)
            const panelId = scenarioPanelId(scenario.slug, index)
            const statusValue = scenario.kind === 'fixture' ? fixtureStatusValue(scenario.json) : null
            const Chevron = isOpen ? ChevronDown : ChevronRight
            const passthrough = scenario.kind === 'passthrough'
            return (
              <section
                key={scenario.slug}
                data-slot="scenario"
                className="grid min-w-0 content-start gap-space-3 border-b border-solid border-rule py-space-4"
              >
                <h3 className="m-0 flex min-w-0 flex-wrap items-center gap-x-[10px] gap-y-space-2 font-mono text-block-title">
                  <button
                    type="button"
                    className="tap-target -mx-1 inline-flex min-w-0 cursor-pointer items-center gap-[10px] rounded-card border-0 bg-transparent px-1 text-left font-[inherit] text-ink hover:underline"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleScenario(scenario.slug)}
                  >
                    <Chevron className="size-icon-small flex-none text-ink-muted" aria-hidden="true" />
                    {passthrough && <Globe className="size-icon-small flex-none" aria-hidden="true" />}
                    {scenario.kind === 'resolver' && (
                      <FileCode className="size-icon-small flex-none" aria-hidden="true" />
                    )}
                    <span className="[overflow-wrap:anywhere]">{scenario.displayName}</span>
                  </button>
                  <StatusPill value={statusValue} />
                  {passthrough &&
                    showBaseUrl &&
                    (scenario.url ? (
                      <span className="min-w-0 font-mono text-[13px] leading-[17px] font-normal tracking-normal text-ink-muted [overflow-wrap:anywhere]">
                        &rarr; {scenario.url}
                      </span>
                    ) : (
                      <Tag tone="alert" problem>
                        base URL not set
                      </Tag>
                    ))}
                  <span className="ml-auto flex items-center gap-space-3">
                    {scenario.isDefault && <Stamp color="blue">default</Stamp>}
                    {passthrough && <Stamp>live</Stamp>}
                  </span>
                </h3>
                {scenario.summary && (
                  <p className="m-0 font-sans text-small text-ink-muted [overflow-wrap:anywhere]">
                    {scenario.summary}
                  </p>
                )}
                <div id={panelId} className="min-w-0" hidden={!isOpen}>
                  <ScenarioContent scenario={scenario} />
                </div>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

function fixtureStatusValue(json: string): unknown {
  return parseFixtureJson(json)?.status ?? null
}

function scenarioPanelId(key: string, index: number): string {
  return `scenario-${index}-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}
