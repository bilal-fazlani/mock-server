import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScenarioPicker } from '../../src/app/components/ScenarioPicker'
import type { ScenarioOption } from '../../src/lib/scenarios'

const scenarios: Record<string, ScenarioOption> = {
  real: { displayName: 'Passthrough', kind: 'passthrough' },
  success: { displayName: 'Hello success', kind: 'fixture' },
  failure: { displayName: 'Hello failure', kind: 'fixture' },
}

// The chip's own <label …> opening tag — the element Radix clones for the hover
// trigger, so it also shows which attributes the trigger injected.
function labelTagForValue(html: string, value: string): string {
  const valueIndex = html.indexOf(`value="${value}"`)
  if (valueIndex === -1) throw new Error(`value ${value} not found`)
  const start = html.slice(0, valueIndex).lastIndexOf('<label')
  if (start === -1) throw new Error(`label for ${value} not found`)
  return html.slice(start, html.indexOf('>', start) + 1)
}

// Enabled chips are hover-card triggers, so Radix injects its own attributes
// (`data-slot`, `data-state`, …) ahead of `class` on the label — read the class
// attribute out of the opening tag rather than assuming it comes first.
function labelClassForValue(html: string, value: string): string {
  const match = labelTagForValue(html, value).match(/class="([^"]*)"/)
  if (!match) throw new Error(`label class for ${value} not found`)
  return match[1]
}

function hasHole(html: string, value: string): boolean {
  return chipForValue(html, value).includes('data-slot="choice-hole"')
}

// One scenario chip's markup: from its radio input to the end of the enclosing
// <label>, so per-slug assertions can never leak into a neighbouring chip.
function chipForValue(html: string, value: string): string {
  const start = html.indexOf(`value="${value}"`)
  if (start === -1) throw new Error(`scenario chip ${value} not found`)
  const end = html.indexOf('</label>', start)
  if (end === -1) throw new Error(`chip ${value} is not closed`)
  return html.slice(start, end)
}

describe('ScenarioPicker', () => {
  it('renders one named radio input per scenario', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="success"
      />,
    )
    expect(html.match(/type="radio"/g)).toHaveLength(3)
    expect(html.match(/name="scenario:hello_world"/g)).toHaveLength(3)
    expect(html).toContain('value="real"')
    expect(html).toContain('value="success"')
    expect(html).toContain('value="failure"')
  })

  it('checks exactly the selected scenario', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="success"
      />,
    )
    expect(html.match(/checked=""/g)).toHaveLength(1)
    // React serializes the boolean attribute before value, so the checked
    // input is provably the `success` one.
    expect(html).toContain('checked="" value="success"')
  })

  it('shows only the scenario label, one line, without the key', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="real"
      />,
    )
    expect(html).toContain('Hello success')
    expect(html).toContain('Passthrough')
    // keys appear only as radio values, never as visible text
    expect(html).not.toMatch(/>failure</)
    expect(html).not.toMatch(/<span class="[^"]*key[^"]*">/)
  })

  it('allows long scenario option text to wrap instead of forcing page overflow', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="success"
      />,
    )
    // The card never exceeds its container, and the name wraps rather than truncating.
    expect(labelClassForValue(html, 'success')).toContain('max-w-full')
    expect(chipForValue(html, 'success')).toContain('class="min-w-0 [overflow-wrap:anywhere]">Hello success<')
    expect(html).not.toContain('truncate')
  })
  it('offers Passthrough last, whatever order the options arrive in', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="success"
      />,
    )
    expect(html.indexOf('value="real"')).toBeGreaterThan(html.indexOf('value="failure"'))
  })
  it('fills the picked choice by how it differs from the catalog', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          default: { displayName: 'Default success', kind: 'fixture' },
          failure: { displayName: 'Failure', kind: 'fixture' },
          real: { displayName: 'Passthrough', kind: 'passthrough' },
        }}
        selected="failure"
      />,
    )
    expect(labelTagForValue(html, 'default')).toContain('data-tone="default"')
    expect(labelTagForValue(html, 'failure')).toContain('data-tone="changed"')
    expect(labelTagForValue(html, 'real')).toContain('data-tone="live"')
    expect(labelClassForValue(html, 'default')).toContain('has-[:checked]:bg-tab-tip')
    expect(labelClassForValue(html, 'failure')).toContain('has-[:checked]:bg-manila')
    expect(labelClassForValue(html, 'real')).toContain('has-[:checked]:bg-tab-warn')
    // The fill is never the only signal: the picked choice is also heavier.
    expect(labelClassForValue(html, 'failure')).toContain('has-[:checked]:font-semibold')
  })

  it('puts the red live stamp beside the group only while Passthrough is picked', () => {
    const render = (selected: string) =>
      renderToStaticMarkup(
        <ScenarioPicker
          system="hello-system"
          endpointSlug="hello_world"
          endpointDisplayName="Hello World"
          scenarios={scenarios}
          selected={selected}
        />,
      )
    expect(render('real')).toMatch(/data-slot="stamp" data-color="red"[^>]*>live</)
    expect(render('success')).not.toContain('data-slot="stamp"')
  })
  it('replaces the radio circle with a file-code icon on resolver chips and a globe on real', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          default: { displayName: 'Default', kind: 'fixture' },
          dynamic: { displayName: 'dynamic', kind: 'resolver' },
          real: { displayName: 'Passthrough', kind: 'passthrough' },
        }}
        selected="default"
      />,
    )
    expect(html).toContain('aria-label="Resolved by code at request time"')
    expect(html).toContain('aria-label="Forwards to the live upstream"')
    // fixtures keep the punched hole; icon chips have none
    expect(hasHole(html, 'default')).toBe(true)
    expect(hasHole(html, 'dynamic')).toBe(false)
    expect(hasHole(html, 'real')).toBe(false)
  })

  it('renders enabled chips as hover-card triggers but leaves unavailable chips bare', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          success: { displayName: 'Hello success', kind: 'fixture' },
          ghost: { displayName: 'ghost — unavailable', kind: 'fixture' },
        }}
        selected="success"
        unavailable={['ghost']}
      />,
    )
    // one trigger (success); the dangling chip gets no data-state attribute
    expect(html.match(/data-state="closed"/g)?.length).toBeGreaterThanOrEqual(1)
    expect(labelTagForValue(html, 'success')).toContain('data-state="closed"')
    // Bare means bare: a dangling pin's view route 404s, so it must not become a
    // trigger — no hover card, no modal, however it is styled.
    expect(labelTagForValue(html, 'ghost')).not.toContain('data-state')
    expect(labelTagForValue(html, 'ghost')).not.toContain('hover-card-trigger')
    expect(labelTagForValue(html, 'ghost')).toContain('data-stale="true"')
  })

  it('does not bring the live stamp down for a pick that was already saved', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{ ...scenarios, real: { displayName: 'Passthrough', kind: 'passthrough' } }}
        selected="real"
      />,
    )
    expect(html).toContain('data-slot="stamp"')
    expect(html).not.toContain('animate-stamp-down')
  })

  it('renders a stale pick first, dashed and struck through, as a disabled radio that still shows as selected', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{ ...scenarios, dynamic: { displayName: 'dynamic — unavailable', kind: 'fixture' } }}
        selected="dynamic"
        unavailable={['dynamic']}
      />,
    )
    expect(labelTagForValue(html, 'dynamic')).toContain('data-stale="true"')
    expect(labelTagForValue(html, 'dynamic')).toContain('title="No longer in the catalog"')
    expect(labelTagForValue(html, 'dynamic')).not.toContain('data-released')
    expect(labelClassForValue(html, 'dynamic')).toContain('border-dashed')
    expect(chipForValue(html, 'dynamic')).toMatch(/<s class="[^"]*font-mono[^"]*">dynamic<\/s>/)
    expect(chipForValue(html, 'dynamic')).not.toContain('unavailable')
    expect(html).toMatch(/<input type="radio" disabled=""[^>]*checked="" value="dynamic"/)
    expect(html.indexOf('value="dynamic"')).toBeLessThan(html.indexOf('value="success"'))
  })

  it('shows an inline warning icon on the passthrough chip when its base URL is not set', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          success: { displayName: 'Hello success', kind: 'fixture' },
          real: { displayName: 'Passthrough', kind: 'passthrough', baseUrlEnv: 'HELLO_SYSTEM_URL', url: null },
        }}
        selected="success"
      />,
    )
    expect(chipForValue(html, 'real')).toContain('aria-label="HELLO_SYSTEM_URL is not set"')
  })

  it('omits the warning icon on the passthrough chip once its base URL resolves', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          success: { displayName: 'Hello success', kind: 'fixture' },
          real: {
            displayName: 'Passthrough',
            kind: 'passthrough',
            baseUrlEnv: 'HELLO_SYSTEM_URL',
            url: 'http://localhost:9999',
          },
        }}
        selected="success"
      />,
    )
    expect(chipForValue(html, 'real')).not.toContain('is not set')
  })

  it('warns on the passthrough chip when only a client certificate var is unset', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={{
          real: {
            displayName: 'Passthrough',
            kind: 'passthrough',
            baseUrlEnv: 'HELLO_SYSTEM_URL',
            url: 'http://localhost:9999',
            clientIdentityUnset: ['HELLO_CERT', 'HELLO_KEY'],
          },
        }}
        selected="real"
      />,
    )
    expect(chipForValue(html, 'real')).toContain('aria-label="HELLO_CERT, HELLO_KEY are not set"')
  })

  it('does not disable scenarios outside the unavailable list', () => {
    const html = renderToStaticMarkup(
      <ScenarioPicker
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        scenarios={scenarios}
        selected="success"
        unavailable={['failure']}
      />,
    )
    expect(labelTagForValue(html, 'success')).not.toContain('data-stale')
    expect(chipForValue(html, 'success')).not.toContain('<s ')
    expect(html).not.toContain('disabled="" value="success"')
  })
})
