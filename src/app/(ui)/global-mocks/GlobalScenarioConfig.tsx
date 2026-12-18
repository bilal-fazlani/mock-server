'use client'

import { useState } from 'react'
import { involvesResolver, type ScenarioOption } from '../../../lib/scenarios'
import { EndpointBlockFoot } from '../../components/EndpointBlock'
import { ResetButton } from '../../components/ResetButton'
import { ScenarioPicker } from '../../components/ScenarioPicker'

/**
 * The global-mocks counterpart of the profile form's `ScenarioConfig`: the
 * scenario picker plus the block's foot, which hangs off whatever is *picked*.
 *
 * It exists to make "Reset resolver history" appear the moment a resolver-backed
 * scenario is selected, exactly as it does on a profile — the rest of
 * `GlobalMocksForm` stays a server component, so this is the smallest island
 * that can hold the live selection.
 */
export function GlobalScenarioConfig({
  system,
  endpointSlug,
  endpointDisplayName,
  fieldName,
  scenarios,
  selected,
  unavailable,
  resetDynamicAction,
}: {
  system: string
  endpointSlug: string
  endpointDisplayName: string
  /** Radio group name — the form is one big grid, so it is endpoint-scoped. */
  fieldName: string
  scenarios: Record<string, ScenarioOption>
  /** The effective selection to start from: stored, or the implicit default. */
  selected: string
  unavailable?: string[]
  /** Server action for the reset-resolver-history button, bound to this endpoint. */
  resetDynamicAction: (formData: FormData) => Promise<void>
}) {
  const [picked, setPicked] = useState(selected)

  return (
    <>
      <ScenarioPicker
        system={system}
        endpointSlug={endpointSlug}
        endpointDisplayName={endpointDisplayName}
        fieldName={fieldName}
        scenarios={scenarios}
        selected={selected}
        unavailable={unavailable}
        onPick={setPicked}
      />
      <EndpointBlockFoot
        catalogHref={`/catalog/${system}/${endpointSlug}`}
        end={
          involvesResolver(scenarios, picked) && (
            <ResetButton formAction={resetDynamicAction}>Reset resolver history</ResetButton>
          )
        }
      />
    </>
  )
}
