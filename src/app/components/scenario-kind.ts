import { DEFAULT_SCENARIO, REAL_SCENARIO, type ScenarioOption } from '../../lib/scenarios'

export type ScenarioTone = 'default' | 'changed' | 'live'

export function scenarioTone(key: string, option?: ScenarioOption): ScenarioTone {
  if (key === REAL_SCENARIO || option?.kind === 'passthrough') return 'live'
  if (key === DEFAULT_SCENARIO) return 'default'
  return 'changed'
}

/** Passthrough is always offered last, whatever order the options arrive in. */
export function passthroughLast(
  scenarios: Record<string, ScenarioOption>,
): Array<[string, ScenarioOption]> {
  const entries = Object.entries(scenarios)
  return [
    ...entries.filter(([, option]) => option.kind !== 'passthrough'),
    ...entries.filter(([, option]) => option.kind === 'passthrough'),
  ]
}

/** Names of the settings a passthrough needs and does not have. */
export function unsetPassthroughSettings(option: ScenarioOption): string[] {
  if (option.kind !== 'passthrough') return []
  return [
    ...(option.url == null && option.baseUrlEnv ? [option.baseUrlEnv] : []),
    ...(option.clientIdentityUnset ?? []),
  ]
}
