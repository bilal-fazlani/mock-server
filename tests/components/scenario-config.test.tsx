import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScenarioConfig, ScenarioOptionRow } from '../../src/app/(ui)/profiles/ScenarioConfig'
import type { ScenarioOption } from '../../src/lib/scenarios'

const scenarios: Record<string, ScenarioOption> = {
  default: { displayName: 'Success', kind: 'fixture' },
  failure: { displayName: 'Failure', kind: 'fixture' },
  timeout: { displayName: 'Timeout', kind: 'fixture' },
  real: { displayName: 'Passthrough', kind: 'passthrough' },
}

// Summaries live on the option, so the dropdown rows and the step hover cards
// have a second line to show.
const seqScenarios: Record<string, ScenarioOption> = {
  default: { displayName: 'Active', summary: 'Customer is in good standing.', status: 200, kind: 'fixture' },
  frozen: { displayName: 'Frozen', summary: 'Account actions blocked.', status: 200, kind: 'fixture' },
  real: { displayName: 'Passthrough', summary: 'Forwards the request to the live upstream service.', kind: 'passthrough' },
}

// Each sequence-step trigger is a <button …>, followed by the slot indicator and
// then the label span whose text is the human-readable name. Find the trigger's
// own opening tag by locating the label text and walking back to the nearest
// enclosing button. Available steps are hover-card triggers, so Radix injects
// its own attributes (`data-slot`, `data-state`, …) ahead of `type`/`class` —
// return the whole tag rather than assuming any attribute order.
function triggerTagForName(html: string, label: string): string {
  const labelIndex = html.indexOf(`>${label}<`)
  if (labelIndex === -1) throw new Error(`label ${label} not found`)
  const start = html.lastIndexOf('<button', labelIndex)
  if (start === -1) throw new Error(`trigger button for ${label} not found`)
  return html.slice(start, html.indexOf('>', start) + 1)
}

// The trigger of the step whose struck-through slug is `gone`.
function staleStepTrigger(html: string): string {
  const slugIndex = html.indexOf('>gone</s>')
  if (slugIndex === -1) throw new Error('stale step not found')
  const start = html.lastIndexOf('<button', slugIndex)
  return html.slice(start, html.indexOf('>', start) + 1)
}

function triggerClassForName(html: string, label: string): string {
  const match = triggerTagForName(html, label).match(/class="([^"]*)"/)
  if (!match) throw new Error(`trigger class for ${label} not found`)
  return match[1]
}

describe('ScenarioConfig', () => {
  it('sets the mode from the title line, beside the heading rather than in it', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection="failure"
        fallback="default"
      />,
    )
    expect(html).toMatch(/<\/h3><div [^>]*role="tablist"/)
    expect(html.indexOf('role="tablist"')).toBeLessThan(html.indexOf('role="tabpanel"'))
  })

  it('renders the single-scenario radio picker for a string selection', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection="failure"
        fallback="default"
      />,
    )
    expect(html.match(/name="scenario:hello_world"/g)).toHaveLength(4)
    expect(html).not.toContain('scenarioSequence:hello_world')
  })

  it('renders the single-scenario picker on the fallback when nothing is selected', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={undefined}
        fallback="default"
      />,
    )
    expect(html).toContain('name="scenario:hello_world"')
  })

  it('renders sequence mode with one scenario picker per step and a hidden JSON field', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'failure', 'default']}
        fallback="default"
      />,
    )
    expect(html).toContain('name="scenarioSequence:hello_world"')
    expect(html).toContain('[&quot;timeout&quot;,&quot;failure&quot;,&quot;default&quot;]')
    expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(3)
    expect(html).not.toContain('<select')
    expect(html).not.toContain('name="scenario:hello_world"')
  })

  it('renders step triggers with a one-line label and scenario-kind colors', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'real', 'default']}
        fallback="default"
      />,
    )
    expect(html).toContain('Timeout')
    // One-line label: only the human-readable name is shown, never the raw key.
    expect(html).not.toMatch(/>timeout</)
    // Scenario-kind color coding on each step's trigger button.
    expect(triggerTagForName(html, 'Timeout')).toContain('data-tone="changed"')
    expect(triggerClassForName(html, 'Timeout')).toContain('bg-manila')
    expect(triggerTagForName(html, 'Passthrough')).toContain('data-tone="live"')
    expect(triggerClassForName(html, 'Passthrough')).toContain('bg-tab-warn')
    expect(triggerTagForName(html, 'Success')).toContain('data-tone="default"')
    expect(triggerClassForName(html, 'Success')).toContain('bg-tab-tip')
  })

  it('falls back to the scenario key as the label when no name exists', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={{ ...scenarios, mystery_case: { displayName: 'mystery_case', kind: 'fixture' } }}
        selection={['mystery_case']}
        fallback="default"
      />,
    )
    expect(html).toContain('mystery_case')
  })

  it('renders a drag handle per step instead of move buttons', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'failure', 'default']}
        fallback="default"
      />,
    )
    expect(html.match(/draggable="true"/g)).toHaveLength(3)
    // A single draggable grip icon per step, labeled for reordering by drag
    // (or arrow keys), rather than a pair of up/down move buttons.
    expect(html.match(/aria-label="Reorder step \d+ — drag, or press the arrow keys"/g)).toHaveLength(3)
    expect(html).toContain('lucide-grip-vertical')
    expect(html).not.toContain('Move step')
  })

  it('says in words that only the last step repeats, without ordinal text', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'default']}
        fallback="default"
      />,
    )
    expect(html.match(/lucide-repeat/g)).toHaveLength(1)
    expect(html.match(/repeats for every further call/g)).toHaveLength(1)
    expect(html.indexOf('repeats for every further call')).toBeGreaterThan(html.indexOf('>Success<'))
    expect(html).not.toContain('1st call')
    expect(html).not.toContain('call onwards')
  })

  it('shows served progress and the next step against the saved sequence', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'failure', 'default']}
        fallback="default"
        servedCount={2}
      />,
    )
    expect(html).toContain('2 calls served')
    const steps = html.match(/<li[^>]*>/g) ?? []
    expect(steps).toHaveLength(3)
    // Two served steps carry a tick instead of their number; the third is next.
    expect(steps[0]).toContain('data-served="true"')
    expect(steps[1]).toContain('data-served="true"')
    expect(steps[2]).not.toContain('data-served')
    expect(steps[2]).toContain('data-next="true"')
    expect(html.match(/aria-label="Step \d, served"/g)).toHaveLength(2)
    expect(html).toMatch(/data-slot="tag" data-tone="info"[^>]*>next</)
  })

  it('switches mode with Single and Sequence tabs', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'default']}
        fallback="default"
      />,
    )
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/role="tab" aria-selected="false"[^>]*>Single</)
    expect(html).toMatch(/role="tab" aria-selected="true"[^>]*>Sequence</)
    expect(html).toContain('Add step')
  })

  it('omits progress when no calls were served', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['timeout', 'default']}
        fallback="default"
      />,
    )
    expect(html).not.toContain('calls served')
  })

  it('shows a dangling single selection as a disabled, checked, struck-through chip under a line naming it', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection="ghost"
        fallback="default"
      />,
    )
    expect(html).toMatch(/<s class="[^"]*">ghost<\/s>/)
    expect(html).not.toContain('unavailable')
    expect(html).toMatch(/<input type="radio" disabled=""[^>]*checked="" value="ghost"/)
    expect(html).toMatch(/The saved pick <code[^>]*>ghost<\/code> is no longer in the catalog\. Pick a scenario and save\./)
  })

  it('shows a dangling sequence step as the dashed, struck-through chip', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['default', 'gone']}
        fallback="default"
      />,
    )
    expect(staleStepTrigger(html)).toContain('data-stale="true"')
    expect(staleStepTrigger(html)).toMatch(/class="[^"]*border-dashed/)
    expect(html).not.toContain('role="option"')
  })

  it('renders each sequence step trigger as a hover-card trigger', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="customer_status"
        endpointDisplayName="Customer Status"
        method="POST"
        path="/hello/world"
        scenarios={seqScenarios}
        selection={['frozen', 'default']}
        fallback="default"
      />,
    )
    // two steps → at least two closed hover-card triggers
    expect(html.match(/data-state="closed"/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps the closed popup out of static markup (options render only when open)', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="customer_status"
        endpointDisplayName="Customer Status"
        method="POST"
        path="/hello/world"
        scenarios={seqScenarios}
        selection={['frozen']}
        fallback="default"
      />,
    )
    expect(html).not.toContain('role="listbox"')
    // summaries therefore appear only via hover cards/popup, not in the base markup
    expect(html).not.toContain('Customer is in good standing.')
  })

  it('leaves a dangling step trigger bare while still wrapping available steps', () => {
    const html = renderToStaticMarkup(
      <ScenarioConfig
        system="hello-system"
        endpointSlug="hello_world"
        endpointDisplayName="Hello World"
        method="POST"
        path="/hello/world"
        scenarios={scenarios}
        selection={['default', 'gone']}
        fallback="default"
      />,
    )
    // The declared step is a hover-card trigger…
    expect(triggerTagForName(html, 'Success')).toContain('data-state="closed"')
    // …but a dangling pin has no catalog entry — its view route 404s, so the
    // trigger must stay bare rather than offer a permanently-failing modal.
    expect(staleStepTrigger(html)).not.toContain('data-state')
    expect(staleStepTrigger(html)).not.toContain('hover-card-trigger')
  })
})

describe('ScenarioOptionRow', () => {
  it('renders an option row with label, summary second line, and selection check', () => {
    const html = renderToStaticMarkup(
      <ScenarioOptionRow slug="default" option={seqScenarios.default} selected onSelect={() => {}} />,
    )
    expect(html).toContain('Active')
    expect(html).toContain('Customer is in good standing.')
    expect(html).toContain('role="option"')
    expect(html).toContain('aria-selected="true"')
  })

  it('renders the globe icon slot for the passthrough option row', () => {
    const html = renderToStaticMarkup(
      <ScenarioOptionRow slug="real" option={seqScenarios.real} selected={false} onSelect={() => {}} />,
    )
    expect(html).toContain('aria-label="Forwards to the live upstream"')
  })
})
