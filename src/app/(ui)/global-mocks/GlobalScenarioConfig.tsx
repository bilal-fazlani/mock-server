'use client'

import { useState } from 'react'
import { involvesResolver, type ScenarioOption } from '../../../lib/scenarios'
import { EndpointBlock, EndpointBlockFoot } from '../../components/EndpointBlock'
import { ResetButton } from '../../components/ResetButton'
import { ScenarioPicker } from '../../components/ScenarioPicker'
import { scenarioTone } from '../../components/scenario-kind'

/**
 * One global endpoint's block. It is a client island so the title line's `live`
 * stamp and "Reset resolver history" follow whatever is picked, before the save.
 */
export function GlobalScenarioConfig({
  system,
  endpointSlug,
  endpointDisplayName,
  method,
  path,
  schema,
  fieldName,
  scenarios,
  selected,
  unavailable = [],
  alerts,
  className,
  resetDynamicAction,
}: {
  system: string
  endpointSlug: string
  endpointDisplayName: string
  method: string
  path: string
  schema: boolean
  /** Radio group name — the form is one big grid, so it is endpoint-scoped. */
  fieldName: string
  scenarios: Record<string, ScenarioOption>
  /** The effective selection to start from: stored, or the implicit default. */
  selected: string
  unavailable?: string[]
  /** The lines above the picker: what is wrong with this endpoint's saved pick. */
  alerts?: React.ReactNode
  className?: string
  /** Server action for the reset-resolver-history button, bound to this endpoint. */
  resetDynamicAction: (formData: FormData) => Promise<void>
}) {
  const [picked, setPicked] = useState(selected)
  const [touched, setTouched] = useState(false)
  const live = !unavailable.includes(picked) && scenarioTone(picked, scenarios[picked]) === 'live'

  return (
    <EndpointBlock
      method={method}
      path={path}
      name={endpointDisplayName}
      schema={schema}
      stale={unavailable.length > 0}
      live={live}
      landing={touched}
      className={className}
    >
      {alerts}
      <ScenarioPicker
        system={system}
        endpointSlug={endpointSlug}
        endpointDisplayName={endpointDisplayName}
        fieldName={fieldName}
        scenarios={scenarios}
        selected={selected}
        unavailable={unavailable}
        onPick={(value) => {
          setPicked(value)
          setTouched(true)
        }}
        liveStamp={false}
      />
      <EndpointBlockFoot
        catalogHref={`/catalog/${system}/${endpointSlug}`}
        start={
          involvesResolver(scenarios, picked) && (
            <ResetButton formAction={resetDynamicAction}>Reset resolver history</ResetButton>
          )
        }
      />
    </EndpointBlock>
  )
}
