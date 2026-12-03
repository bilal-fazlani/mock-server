import { describe, expect, it } from 'vitest'
import {
  mockAllPassthrough,
  passthroughEndpoints,
  undoMockAll,
  type ScenarioRadio,
} from '../../src/lib/profiles/mock-all'

// A stand-in for one endpoint's Single-mode radio group: clicking a radio
// checks it and unchecks its siblings, as the browser does.
function group(endpointSlug: string, values: string[], checked: string, disabled: string[] = []) {
  const radios: ScenarioRadio[] = values.map((value) => ({
    name: `scenario:${endpointSlug}`,
    value,
    checked: value === checked,
    disabled: disabled.includes(value),
    click() {
      for (const r of radios) r.checked = r === this
    },
  }))
  return radios
}

function checkedIn(radios: ScenarioRadio[], endpointSlug: string): string | undefined {
  return radios.find((r) => r.name === `scenario:${endpointSlug}` && r.checked)?.value
}

describe('passthroughEndpoints', () => {
  it('lists only Single-mode endpoints currently on passthrough', () => {
    const radios = [
      ...group('orders', ['real', 'default'], 'real'),
      ...group('status', ['real', 'default', 'frozen'], 'frozen'),
      ...group('hello', ['real', 'default'], 'real'),
    ]
    expect(passthroughEndpoints(radios)).toEqual(['orders', 'hello'])
  })

  it('ignores inputs that are not Single-mode scenario radios', () => {
    // A sequence renders a hidden `scenarioSequence:<slug>` field, not radios.
    const radios: ScenarioRadio[] = [
      { name: 'scenarioSequence:orders', value: 'real', checked: true, disabled: false, click() {} },
      { name: 'globalScenario:orders', value: 'real', checked: true, disabled: false, click() {} },
    ]
    expect(passthroughEndpoints(radios)).toEqual([])
  })

  it('skips an endpoint whose default radio is missing or disabled', () => {
    const radios = [
      ...group('orders', ['real', 'failure'], 'real'),
      ...group('status', ['real', 'default'], 'real', ['default']),
    ]
    expect(passthroughEndpoints(radios)).toEqual([])
  })
})

describe('mockAllPassthrough', () => {
  it('switches passthrough endpoints to default and leaves other picks alone', () => {
    const radios = [
      ...group('orders', ['real', 'default'], 'real'),
      ...group('status', ['real', 'default', 'frozen'], 'frozen'),
    ]
    expect(mockAllPassthrough(radios)).toEqual(['orders'])
    expect(checkedIn(radios, 'orders')).toBe('default')
    expect(checkedIn(radios, 'status')).toBe('frozen')
    expect(passthroughEndpoints(radios)).toEqual([])
  })
})

describe('undoMockAll', () => {
  it('puts switched endpoints back on passthrough', () => {
    const radios = [
      ...group('orders', ['real', 'default'], 'real'),
      ...group('hello', ['real', 'default'], 'real'),
    ]
    const switched = mockAllPassthrough(radios)
    expect(undoMockAll(radios, switched)).toEqual(['orders', 'hello'])
    expect(checkedIn(radios, 'orders')).toBe('real')
    expect(checkedIn(radios, 'hello')).toBe('real')
  })

  it('leaves an endpoint alone if it was changed after the switch', () => {
    const radios = [
      ...group('orders', ['real', 'default', 'failure'], 'real'),
      ...group('hello', ['real', 'default'], 'real'),
    ]
    const switched = mockAllPassthrough(radios)
    radios.find((r) => r.name === 'scenario:orders' && r.value === 'failure')!.click()
    expect(undoMockAll(radios, switched)).toEqual(['hello'])
    expect(checkedIn(radios, 'orders')).toBe('failure')
  })

  it('skips an endpoint that is no longer in Single mode', () => {
    const radios = group('hello', ['real', 'default'], 'real')
    const switched = mockAllPassthrough(radios)
    // Switching to Sequence unmounts the radios.
    expect(undoMockAll([], switched)).toEqual([])
  })
})
