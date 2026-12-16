import type { MockProfile, ScenarioSelection } from './store'

/**
 * One thing a profile save changed. An absent `from` or `to` means "not set":
 * no display name, no pick for the endpoint (so it serves its default), or no
 * expiry.
 */
export interface ProfileChange {
  field: 'displayName' | 'scenario' | 'ttl'
  /** The endpoint slug, for a `scenario` change. */
  endpoint?: string
  from?: string | string[]
  to?: string | string[]
}

type ProfileState = Pick<MockProfile, 'displayName' | 'endpointScenarios' | 'ttl'>

function same(a: ScenarioSelection | undefined, b: ScenarioSelection | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

function change(
  field: ProfileChange['field'],
  from: ScenarioSelection | undefined,
  to: ScenarioSelection | undefined,
  endpoint?: string,
): ProfileChange {
  return {
    field,
    ...(endpoint !== undefined && { endpoint }),
    ...(from !== undefined && { from }),
    ...(to !== undefined && { to }),
  }
}

/** What turning `before` (null for a new profile) into `after` changed, endpoints in slug order. */
export function profileChanges(before: ProfileState | null, after: ProfileState): ProfileChange[] {
  const changes: ProfileChange[] = []
  if (!same(before?.displayName, after.displayName)) {
    changes.push(change('displayName', before?.displayName, after.displayName))
  }
  const endpoints = new Set([
    ...Object.keys(before?.endpointScenarios ?? {}),
    ...Object.keys(after.endpointScenarios),
  ])
  for (const endpoint of [...endpoints].sort()) {
    const from = before?.endpointScenarios[endpoint]
    const to = after.endpointScenarios[endpoint]
    if (!same(from, to)) changes.push(change('scenario', from, to, endpoint))
  }
  if (!same(before?.ttl, after.ttl)) changes.push(change('ttl', before?.ttl, after.ttl))
  return changes
}
