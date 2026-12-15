import { DEFAULT_SCENARIO, REAL_SCENARIO } from '../scenarios'

/**
 * The slice of an `<input type="radio">` the "Switch passthrough to mocks" button
 * reads and drives. Kept structural so the rules below can be exercised
 * without a DOM.
 */
export interface ScenarioRadio {
  name: string
  value: string
  checked: boolean
  disabled: boolean
  click(): void
}

const SINGLE_PREFIX = 'scenario:'

function endpointOf(radio: ScenarioRadio): string | null {
  return radio.name.startsWith(SINGLE_PREFIX) ? radio.name.slice(SINGLE_PREFIX.length) : null
}

function radioFor(
  radios: readonly ScenarioRadio[],
  endpointSlug: string,
  value: string,
): ScenarioRadio | undefined {
  return radios.find((r) => endpointOf(r) === endpointSlug && r.value === value)
}

/**
 * Endpoints the button would switch: in Single mode (only Single mode renders
 * `scenario:<slug>` radios, so sequences are never touched), currently on
 * passthrough, and with a selectable `default` scenario to switch to.
 */
export function passthroughEndpoints(radios: readonly ScenarioRadio[]): string[] {
  const slugs: string[] = []
  for (const radio of radios) {
    const slug = endpointOf(radio)
    if (slug === null || radio.value !== REAL_SCENARIO || !radio.checked) continue
    const target = radioFor(radios, slug, DEFAULT_SCENARIO)
    if (target && !target.disabled) slugs.push(slug)
  }
  return slugs
}

/**
 * Switch every passthrough endpoint to its `default` scenario by clicking the
 * radio, so each endpoint's own change handling runs exactly as if the user
 * had picked it. Returns the endpoints switched, for undo.
 */
export function mockAllPassthrough(radios: readonly ScenarioRadio[]): string[] {
  const slugs = passthroughEndpoints(radios)
  for (const slug of slugs) radioFor(radios, slug, DEFAULT_SCENARIO)?.click()
  return slugs
}

/**
 * Put the given endpoints back on passthrough. An endpoint is restored only if
 * it is still in Single mode on `default` — anything the user changed since is
 * left alone. Returns the endpoints restored.
 */
export function undoMockAll(radios: readonly ScenarioRadio[], endpointSlugs: readonly string[]): string[] {
  const restored: string[] = []
  for (const slug of endpointSlugs) {
    if (!radioFor(radios, slug, DEFAULT_SCENARIO)?.checked) continue
    const real = radioFor(radios, slug, REAL_SCENARIO)
    if (!real || real.disabled) continue
    real.click()
    restored.push(slug)
  }
  return restored
}
