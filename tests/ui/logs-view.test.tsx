import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LogsView } from '../../src/app/(ui)/logs/LogsView'
import type { LogSummaryView } from '../../src/app/(ui)/logs/types'

function summary(logId: string): LogSummaryView {
  return {
    logId,
    ts: '2026-07-07T09:00:00.000Z',
    kind: 'request',
    method: 'GET',
    path: '/x',
    query: '',
    outcome: 'fixture',
    response: { status: 200 },
    trace: {},
  } as LogSummaryView
}

const options = {
  profiles: [{ profileId: 'customer-123', displayName: 'Happy path' }],
  endpoints: [
    {
      name: 'request_transfer_assessment',
      displayName: 'Request Transfer Assessment',
      method: 'POST',
      path: '/request-transfer-assessment',
    },
  ],
}

describe('LogsView search', () => {
  it('renders one search box in place of separate filters, with no status toggles', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[]} options={options} />)
    expect(html).toContain('aria-label="Search logs"')
    expect(html).not.toContain('>Unmatched</button>')
    expect(html).not.toContain('Clear search')
    expect(html).not.toContain('Filter by profile')
    expect(html).not.toContain('Filter by log id')
    expect(html).toContain('No log entries yet')
  })

  it('starts from the query in the URL', () => {
    const html = renderToStaticMarkup(
      <LogsView initialEntries={[]} options={options} initialQuery="status:4xx profile:customer-123" />,
    )
    expect(html).toContain('value="status:4xx profile:customer-123"')
    expect(html).toContain('aria-label="Clear search"')
    expect(html).toContain('No log entries match this search.')
  })

  it('says why a filter value can never match', () => {
    const html = renderToStaticMarkup(
      <LogsView initialEntries={[]} options={options} initialQuery="status:abc" />,
    )
    expect(html).toContain("status:abc isn&#x27;t a status")
  })

  it('keeps Clear logs out of the toolbar, in the actions menu', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[summary('lg_1')]} options={options} />)
    expect(html).toContain('aria-label="More log actions"')
    expect(html).not.toContain('Clear all logs')
  })
})

describe('LogsView page', () => {
  it('is one page card under the Logs tab, wide, with the zone beside the title', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[summary('lg_1')]} options={options} />)
    expect(html).toContain('data-wide-page="true"')
    expect(html).toMatch(/data-slot="tab"[^>]*>Logs</)
    expect(html).toMatch(/<h1[^>]*>Request logs<span[^>]*><span data-logs-timezone="true">Times in UTC</)
    expect(html).toContain('placeholder="Search path, profile, log ID… or status:4xx"')
  })

  it('shows Live as a pressed button with a dot and the word', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[]} options={options} />)
    expect(html).toMatch(/aria-pressed="true"[^>]*><span aria-hidden="true" data-state="on"[^>]*><\/span>Live</)
  })

  it('sets a filter query in mono and a plain-words query in sans', () => {
    const filtered = renderToStaticMarkup(<LogsView initialEntries={[]} options={options} initialQuery="status:4xx" />)
    expect(filtered).toMatch(/<input[^>]*font-mono/)
    const words = renderToStaticMarkup(<LogsView initialEntries={[]} options={options} initialQuery="wallet" />)
    expect(words).not.toMatch(/<input[^>]*font-mono/)
  })

  it('lists rows in a table with sentence-case headers', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[summary('lg_1')]} options={options} />)
    expect(html).toContain('<table')
    for (const header of ['Time', 'Status', 'Method', 'Path', 'Endpoint · outcome', 'Profile']) {
      expect(html).toMatch(new RegExp(`<th[^>]*>${header}</th>`))
    }
  })
})

describe('LogsView timezone', () => {
  it('labels the zone on the time column and dates rows with a divider, starting at UTC on the server', () => {
    const html = renderToStaticMarkup(<LogsView initialEntries={[summary('lg_1')]} options={options} />)
    expect(html).toContain('title="Times in UTC"')
    // The server render must be UTC so the first client render matches it; the
    // browser zone is swapped in after mount by useTimeZone.
    expect(html).toContain('>2026-07-07<')
    expect(html).toContain('>09:00:00.000<')
  })
})

describe('LogsView pagination', () => {
  it('renders a scroll container and an infinite-scroll sentinel when there are entries', () => {
    const html = renderToStaticMarkup(
      <LogsView
        initialEntries={[summary('lg_1'), summary('lg_2')]}
        options={options}
       
      />,
    )
    expect(html).toContain('data-logs-scroll')
    expect(html).toContain('data-logs-sentinel')
  })

  it('does not render the sentinel when there are no entries', () => {
    const html = renderToStaticMarkup(
      <LogsView initialEntries={[]} options={options} />,
    )
    expect(html).not.toContain('data-logs-sentinel')
    expect(html).toContain('No log entries yet')
  })
})
