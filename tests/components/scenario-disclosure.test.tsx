import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  ScenarioDisclosure,
  ScenarioHoverCardBody,
  ScenarioResponseModalBody,
  ScenarioResponseTitle,
} from '../../src/app/components/ScenarioDisclosure'
import { Dialog } from '../../src/app/components/ui/dialog'
import type { ScenarioView } from '../../src/app/(ui)/catalog/scenario-view'

const frozen = { displayName: 'Frozen', summary: 'Account is frozen', status: 403, kind: 'fixture' as const }

// The body is mounted under an open `Dialog` root, as in the component.
// `DialogContent` itself is portalled, and Radix portals render nothing under
// `renderToStaticMarkup` (see tests/components/ui-primitives).
function renderModalBody(body: React.ReactElement): string {
  return renderToStaticMarkup(<Dialog open>{body}</Dialog>)
}

describe('ScenarioHoverCardBody', () => {
  it('reads the full status line for a less common status', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e" option={{ displayName: 'Unpaid', status: 402, kind: 'fixture' }} />,
    )
    expect(html).toContain('HTTP 402 Payment Required')
  })
  it('renders label, status tag, summary, and one link to the response', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody option={frozen} catalogHref="/catalog/s/e" onViewResponse={() => {}} />,
    )
    expect(html).toContain('Frozen')
    expect(html).toContain('HTTP 403 Forbidden')
    expect(html).toContain('Account is frozen')
    expect(html).toMatch(/<a href="\/catalog\/s\/e"[^>]*>View full response/)
    // A hover card never holds a button.
    expect(html).not.toContain('<button')
  })
  it('labels the resolver button as code and omits the pill without a status', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e" option={{ displayName: 'dynamic', summary: 's', kind: 'resolver' }} onViewResponse={() => {}} />,
    )
    expect(html).toContain('View resolver code')
    expect(html).not.toContain('HTTP')
  })
  it('renders passthrough with its live stamp and no response link', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e" option={{ displayName: 'Passthrough', summary: 'Forwards the request to the live upstream service.', kind: 'passthrough' }} />,
    )
    expect(html).toMatch(/data-slot="stamp" data-color="red"[^>]*>live</)
    expect(html).toContain('aria-hidden="true"><circle')
    expect(html).not.toContain('View full response')
  })
  it('shows the resolved upstream url for passthrough when the base url is set', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e"
        option={{
          displayName: 'Passthrough',
          summary: 'Forwards the request to the live upstream service.',
          kind: 'passthrough',
          baseUrlEnv: 'HELLO_SYSTEM_URL',
          url: 'http://localhost:9999',
        }}
      />,
    )
    expect(html).toContain('http://localhost:9999')
    expect(html).not.toContain('is not set')
  })
  it('warns which env var is unset for passthrough when the base url is missing', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e"
        option={{
          displayName: 'Passthrough',
          summary: 'Forwards the request to the live upstream service.',
          kind: 'passthrough',
          baseUrlEnv: 'HELLO_SYSTEM_URL',
          url: null,
        }}
      />,
    )
    expect(html).toContain('HELLO_SYSTEM_URL')
    expect(html).toContain('is not set')
  })
  it('warns for each unset client certificate var on passthrough', () => {
    const html = renderToStaticMarkup(
      <ScenarioHoverCardBody catalogHref="/catalog/s/e"
        option={{
          displayName: 'Passthrough',
          kind: 'passthrough',
          baseUrlEnv: 'HELLO_SYSTEM_URL',
          url: 'http://localhost:9999',
          clientIdentityUnset: ['HELLO_CERT'],
        }}
      />,
    )
    expect(html).toContain('HELLO_CERT')
    expect(html).toContain('is not set')
  })
  it('omits the summary line when the option has none', () => {
    const html = renderToStaticMarkup(<ScenarioHoverCardBody catalogHref="/catalog/s/e" option={{ displayName: 'Plain', status: 200, kind: 'fixture' }} onViewResponse={() => {}} />)
    expect(html).toContain('HTTP 200 OK')
    expect(html).not.toContain('data-slot="scenario-summary"')
  })
})

describe('ScenarioResponseModalBody', () => {
  const view: ScenarioView = {
    slug: 'frozen', displayName: 'Frozen', isDefault: false, kind: 'fixture',
    json: JSON.stringify({ status: 403, body: {} }), html: '<pre class="shiki"><code>{}</code></pre>',
  }
  it('titles the dialog with the scenario and its status', () => {
    const html = renderToStaticMarkup(<ScenarioResponseTitle option={frozen} />)
    expect(html).toContain('Frozen')
    expect(html).toContain('HTTP 403 Forbidden')
  })
  it('renders content and the catalog link when ready', () => {
    const html = renderModalBody(
      <ScenarioResponseModalBody
        state={{ kind: 'ready', view }}
        option={frozen}
        catalogHref="/catalog/hello-system/customer_status"
        endpointDisplayName="Customer Status"
      />,
    )
    expect(html).toContain('shiki')
    expect(html).toContain('href="/catalog/hello-system/customer_status"')
    expect(html).toContain('Open Customer Status in the catalog')
    expect(html).toContain('Account is frozen')
    // Ready means the skeleton and the failure notice are both gone.
    expect(html).not.toContain('Loading response')
    expect(html).not.toContain('Could not load')
  })
  it('renders the error state with a retry button', () => {
    const html = renderModalBody(
      <ScenarioResponseModalBody state={{ kind: 'error', retry: () => {} }} option={frozen} catalogHref="/x" endpointDisplayName="X" />,
    )
    expect(html).toContain('Could not load')
    expect(html).toContain('Retry')
    expect(html).toMatch(/<button[^>]*>Retry<\/button>/)
    // No stale response body, and the skeleton has given way to the notice.
    expect(html).not.toContain('shiki')
    expect(html).not.toContain('Loading response')
  })
  it('renders a labelled skeleton while loading', () => {
    const html = renderModalBody(
      <ScenarioResponseModalBody state={{ kind: 'loading' }} option={frozen} catalogHref="/x" endpointDisplayName="X" />,
    )
    expect(html).toContain('aria-label="Loading response"')
    // The catalog escape hatch is available before the body lands.
    expect(html).toContain('Open X in the catalog')
    expect(html).not.toContain('Could not load')
  })
  it('waits on a ruled code block rather than grey bars', () => {
    const html = renderModalBody(
      <ScenarioResponseModalBody state={{ kind: 'loading' }} option={frozen} catalogHref="/x" endpointDisplayName="X" />,
    )
    expect(html).toContain('data-slot="code-block"')
    expect(html).toContain('data-state="loading"')
    expect(html).not.toContain('shimmer')
  })
})

describe('ScenarioDisclosure', () => {
  it('wraps its child as the hover trigger without altering the element', () => {
    const html = renderToStaticMarkup(
      <ScenarioDisclosure system="s" endpointSlug="e" endpointDisplayName="E" slug="frozen" option={frozen}>
        <button type="button">chip</button>
      </ScenarioDisclosure>,
    )
    expect(html).toContain('>chip</button>')
    expect(html).toContain('data-state="closed"')
    // Discriminating asChild check: the trigger props must land ON the child
    // button, not on a Radix-rendered wrapper (HoverCardTrigger defaults to an
    // anchor). Both halves matter — no wrapper, and the state attribute is the
    // button's own.
    expect(html).not.toMatch(/<a[^>]*>\s*<button/)
    expect(html).toMatch(/<button[^>]*data-state="closed"[^>]*>chip<\/button>/)
  })
})
