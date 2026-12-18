import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LogDayDivider, LogRow } from '../../src/app/(ui)/logs/LogRow'
import type { LogEntryView } from '../../src/app/(ui)/logs/types'

function entry(overrides: Partial<LogEntryView> = {}): LogEntryView {
  return {
    logId: 'lg_abc123',
    ts: '2026-07-07T09:14:03.120Z',
    durationMs: 12,
    kind: 'request',
    profileId: 'customer-123',
    system: 'hello-system',
    endpoint: 'hello_world',
    method: 'POST',
    path: '/request-transfer-assessment',
    query: '',
    request: { headers: { 'content-type': 'application/json' }, body: { orderId: 'evt-1' }, truncated: false },
    response: { status: 200, headers: {}, body: { ok: true }, truncated: false },
    outcome: 'fixture',
    trace: {
      profileResolution: { selector: '$.accountID', value: 'customer-123', via: 'direct' },
      scenario: 'failure',
      scenarioSource: 'sequence',
      sequence: { step: 2, of: 3, served: 2 },
      placeholders: { '{{$.customerId}}': 'c1' },
    },
    ...overrides,
  }
}

function countOccurrences(text: string, pattern: string): number {
  return text.split(pattern).length - 1
}

/** The value of the expanded entry's Key-value row labelled `label`. */
function kvRow(html: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.match(new RegExp(`<dt[^>]*>(?:<svg.*?</svg>)?${escaped}</dt><dd[^>]*>([\\s\\S]*?)</dd>`))?.[1] ?? ''
}

describe('LogRow', () => {
  it('renders the collapsed summary line as plain text in fixed columns', () => {
    const html = renderToStaticMarkup(
      <LogRow
        entry={entry()}
        systemLabels={{ 'hello-system': 'Hello System' }}
        endpointLabels={{ 'hello-system/hello_world': 'Hello World' }}
        scenarioLabels={{
          'hello-system/hello_world/failure': 'Failure',
        }}
      />,
    )
    expect(html).toContain('>POST<')
    expect(html).toContain('/request-transfer-assessment')
    expect(html).toContain('>Hello World<')
    expect(html).toContain('>Failure<')
    expect(html).not.toContain('>failure<')
    expect(html).toContain('>200<')
    expect(html).toContain('>customer-123<')
    expect(html).not.toContain('12 ms')
    expect(html).not.toContain('rounded-full')
  })

  it('leaves the duration to the expanded entry, even for a response with no body', () => {
    const empty = entry({ response: { status: 204, headers: {}, body: undefined, truncated: false } })
    const html = renderToStaticMarkup(<LogRow entry={empty} defaultExpanded initialDetail={empty} />)
    expect(html).toContain('>Response · 12 ms<')
    expect(html).toContain('No body.')
  })

  it('shows the system only when asked, and the profile unless told not to', () => {
    const plain = renderToStaticMarkup(
      <LogRow entry={entry()} systemLabels={{ 'hello-system': 'Hello System' }} />,
    )
    expect(plain).not.toContain('Hello System')
    expect(plain).toContain('>customer-123<')
    const tuned = renderToStaticMarkup(
      <LogRow entry={entry()} systemLabels={{ 'hello-system': 'Hello System' }} showSystem showProfile={false} />,
    )
    expect(tuned).toContain('>Hello System<')
    expect(tuned).not.toContain('>customer-123<')
  })

  it('renders values as filter buttons only when the list can filter', () => {
    const filterable = renderToStaticMarkup(<LogRow entry={entry()} onFilter={() => {}} />)
    expect(filterable).toContain('title="Show only status:200"')
    expect(filterable).toContain('title="Show only profile:customer-123"')
    expect(filterable).toContain('title="Show only scenario:failure"')
    const readOnly = renderToStaticMarkup(<LogRow entry={entry()} />)
    expect(readOnly).not.toContain('Show only')
  })

  it('renders the time of day, leaving the date to the list', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} />)
    expect(html).toContain('>09:14:03.120<')
  })

  it('renders the timestamp in the given zone and keeps UTC in the tooltip', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} timeZone="Asia/Tokyo" />)
    expect(html).toContain('>18:14:03.120<')
    expect(html).toContain('title="2026-07-07 09:14:03.120 UTC"')
  })

  it('falls back to UTC without a zone, so the server render matches first hydration', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} />)
    expect(html).toContain('title="2026-07-07 09:14:03.120 UTC"')
    expect(html).not.toContain('18:14:03.120')
  })

  it('renders highlighted markup for a body when the detail route supplied it', () => {
    const full = entry()
    const html = renderToStaticMarkup(
      <LogRow
        entry={full}
        defaultExpanded
        initialDetail={full}
        initialBodyHtml={{ request: '<pre class="shiki"><span>REQ_HIGHLIGHTED</span></pre>' }}
      />,
    )
    expect(html).toContain('REQ_HIGHLIGHTED')
    expect(html).toContain('class="shiki"')
  })

  it('falls back to a plain pre for a body with no markup, so nothing is lost', () => {
    const full = entry()
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    // The response body still renders, just uncoloured.
    expect(html).toContain('&quot;ok&quot;: true')
    expect(html).not.toContain('class="shiki"')
  })

  it('links the profile ID when the profile exists', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} />)
    expect(html).toContain('href="/profiles/customer-123"')
  })

  it('does not link a profile the unmocked-user policy stood in for', () => {
    // The link would only ever 404 — nothing was ever stored under this ID.
    const missing = entry({
      profileId: 'test1',
      trace: { scenario: 'default', scenarioSource: 'unmocked_policy' },
    })
    const html = renderToStaticMarkup(<LogRow entry={missing} />)
    expect(html).not.toContain('href="/profiles/test1"')
    expect(html).toContain('test1')
    expect(html).toContain('No profile &quot;test1&quot; exists')
  })

  it('marks a missing profile with warning colour and a tooltip, not an alert icon', () => {
    // A missing profile under DEFAULT_MOCK is the configured outcome, not a
    // fault, so it reads as a state (colour + tooltip) rather than an alarm.
    const missing = entry({
      profileId: 'test1',
      trace: { scenario: 'default', scenarioSource: 'unmocked_policy' },
    })
    const html = renderToStaticMarkup(<LogRow entry={missing} />)
    expect(html).toContain('No profile &quot;test1&quot; exists')
    expect(html).not.toContain('lucide-triangle-alert')
  })

  it('does not link a profile the ERROR policy rejected', () => {
    const rejected = entry({
      profileId: 'test1',
      trace: {},
      error: { code: 'profile_not_found', message: 'profile "test1" not found' },
    })
    const html = renderToStaticMarkup(<LogRow entry={rejected} />)
    expect(html).not.toContain('href="/profiles/test1"')
  })

  it('marks the resolved profile in the trace, but not the selector that found it', () => {
    const missing = entry({
      profileId: 'test1',
      trace: {
        scenario: 'default',
        scenarioSource: 'unmocked_policy',
        profileResolution: { selector: '$.customerId', value: 'test1', via: 'direct' },
      },
    })
    const html = renderToStaticMarkup(<LogRow entry={missing} defaultExpanded initialDetail={missing} />)
    const row = kvRow(html, 'Profile ID')
    expect(row).toContain('title="$.customerId\nNo profile &quot;test1&quot; exists">test1</span>')
    expect(row).not.toContain('href=')
  })

  it('shows picked → returned when a resolver ran', () => {
    const full = entry({
      trace: {
        scenario: 'hold',
        scenarioSource: 'implicit',
        resolver: { slug: 'default', returned: 'hold' },
      },
    })
    const html = renderToStaticMarkup(<LogRow entry={full} />)
    expect(html).toContain('default → hold')
  })

  it('folds a resolver into the Scenario row instead of a row of its own', () => {
    const full = entry({
      trace: {
        scenario: 'hold',
        scenarioSource: 'implicit',
        resolver: { slug: 'default', returned: 'hold' },
      },
    })
    const html = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )
    expect(html).not.toMatch(/<dt[^>]*>Resolver<\/dt>/)
    expect(kvRow(html, 'Scenario')).toContain('default → hold')
  })

  it('falls back to the scenario slug when no label is available', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} />)
    expect(html).toContain('failure')
  })

  it('falls back to the system and endpoint slugs when no label is available', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} showSystem />)
    expect(html).toContain('>hello-system<')
    expect(html).toContain('>hello_world<')
  })

  it('marks a request the server could not serve with an alert Tag, never a tinted row or edge', () => {
    const html = renderToStaticMarkup(
      <LogRow
        entry={entry({
          outcome: 'error',
          error: { code: 'mapping_not_found', message: 'no mapping' },
          response: { status: 404, headers: {}, body: {}, truncated: false },
          trace: {},
          profileId: undefined,
        })}
      />,
    )
    expect(html).toMatch(/data-tone="alert"[^>]*title="mapping_not_found"><svg[^>]*lucide-triangle-alert[^>]*>.*<\/svg>mapping not found</)
    expect(html).toMatch(/data-tone="alert"[^>]*>404</)
    expect(html).not.toContain('shadow')
  })

  it('states an expanded error once, as its message, with the code on hover rather than in a pill', () => {
    const failed = entry({
      outcome: 'error',
      error: { code: 'request_schema_invalid', message: 'request does not match schema' },
      response: { status: 400, headers: {}, body: {}, truncated: false },
    })
    const html = renderToStaticMarkup(<LogRow entry={failed} defaultExpanded initialDetail={failed} />)
    expect(html).toContain('title="request_schema_invalid"><svg')
    expect(html).toContain('>request does not match schema<')
    expect(html).not.toContain('>request_schema_invalid<')
  })

  it('says a schema failure once: as the row reason and on the heading, not again as an icon or error line', () => {
    const failed = entry({
      outcome: 'error',
      error: { code: 'request_schema_invalid', message: 'request does not match schema' },
      response: { status: 400, headers: {}, body: {}, truncated: false },
      trace: {
        validation: {
          request: 'failed',
          issues: { request: { list: [{ path: '/customerId', message: 'must be string' }], total: 1 } },
        },
      },
    })
    const collapsed = renderToStaticMarkup(<LogRow entry={failed} />)
    expect(collapsed).toContain('>request schema invalid<')
    expect(collapsed).not.toContain('endpoint schema')
    const expanded = renderToStaticMarkup(<LogRow entry={failed} defaultExpanded initialDetail={failed} />)
    expect(expanded).not.toContain('request does not match schema')
    expect(countOccurrences(expanded, 'title="Request doesn&#x27;t match the endpoint schema — 1 issue"')).toBe(1)
    expect(expanded).toContain('1 schema issue<')
    expect(kvRow(expanded, 'Error')).toBe('')
    expect(expanded).toContain('must be string')
  })

  it('renders admin entries with their action', () => {
    const html = renderToStaticMarkup(
      <LogRow
        entry={entry({
          kind: 'admin',
          method: undefined,
          path: undefined,
          outcome: undefined,
          request: undefined,
          response: undefined,
          trace: { adminAction: 'progress_reset', adminEndpoint: 'hello_world' },
        })}
      />,
    )
    expect(html).toMatch(/data-tone="outline"[^>]*>admin</)
    expect(html).toContain('>progress reset<')
    expect(html).toContain('>hello_world<')
  })

  it('summarises a profile save on its row and lists each change when expanded', () => {
    const saved = (profileChanges: NonNullable<LogEntryView['trace']['profileChanges']>) =>
      entry({
        kind: 'admin',
        method: undefined,
        path: undefined,
        outcome: undefined,
        request: undefined,
        response: undefined,
        trace: { adminAction: 'profile_saved', profileChanges },
      })
    const labels = {
      endpointLabels: { 'hello-system/hello_world': 'Hello World' },
      scenarioLabels: {
        'hello-system/hello_world/default': 'Greeting',
        'hello-system/hello_world/failure': 'Greeting unavailable',
      },
    }
    const one = saved([{ field: 'scenario', endpoint: 'hello_world', from: 'default', to: 'failure' }])
    // One change or several, the row names what changed and leaves the values to the expanded entry.
    expect(renderToStaticMarkup(<LogRow entry={one} {...labels} />)).toContain('>Hello World<')

    const many = saved([
      { field: 'displayName', to: 'Gold' },
      { field: 'scenario', endpoint: 'hello_world', from: 'failure', to: ['default', 'failure'] },
      { field: 'ttl', from: '2h' },
    ])
    expect(renderToStaticMarkup(<LogRow entry={many} {...labels} />)).toContain('>Display name, Hello World, Expiry<')
    // An entry from before no-change saves stopped being logged still renders, with nothing to summarise.
    expect(renderToStaticMarkup(<LogRow entry={saved([])} {...labels} />)).toContain('>profile saved<')
    expect(renderToStaticMarkup(<LogRow entry={saved([])} {...labels} />)).not.toContain('no changes')
    expect(renderToStaticMarkup(<LogRow entry={saved([])} {...labels} defaultExpanded initialDetail={saved([])} />)).not.toContain(
      '>changed<',
    )
    const expanded = renderToStaticMarkup(
      <LogRow
        entry={many}
        {...labels}
        endpointRoutes={{ 'hello-system/hello_world': { method: 'POST', path: '/hello/world' } }}
        defaultExpanded
        initialDetail={many}
      />,
    )
    expect(expanded).toContain('>Display name<')
    expect(expanded).toContain('>None<')
    // Scenario picks are drawn as the profile page's chips, under the endpoint's method, path and name.
    expect(expanded).toContain('>/hello/world</code>')
    expect(expanded).toContain('>Sequence<')
    // After the arrow, each step in its state colour; before it, the replaced pick crossed out.
    expect(countOccurrences(expanded, 'data-tone="changed" data-picked="true"')).toBe(1)
    expect(countOccurrences(expanded, 'data-tone="default" data-picked="true"')).toBe(1)
    expect(expanded).toMatch(/data-tone="changed" data-was="true"[^>]*>.*?Greeting unavailable</)
    expect(countOccurrences(expanded, 'data-was="true"')).toBe(1)
    expect(countOccurrences(expanded, 'aria-label="changed to"')).toBe(3)
    expect(expanded).toContain('>Slides by 2h<')
    expect(expanded).toContain('>Never expires<')
  })

  it('writes a missing before as Not picked or None, never crossed out, and keeps the icons of Passthrough and resolvers', () => {
    const changed = entry({
      kind: 'admin',
      method: undefined,
      path: undefined,
      outcome: undefined,
      request: undefined,
      response: undefined,
      trace: {
        adminAction: 'profile_saved',
        profileChanges: [
          { field: 'displayName', to: 'Gold' },
          { field: 'scenario', endpoint: 'orders', to: 'real' },
          { field: 'scenario', endpoint: 'hello_world', from: 'dynamic', to: 'failure' },
        ],
      },
    })
    const html = renderToStaticMarkup(
      <LogRow
        entry={changed}
        resolverScenarios={['hello-system/hello_world/dynamic']}
        defaultExpanded
        initialDetail={changed}
      />,
    )
    expect(html).toContain('>changed<')
    expect(html).toContain('>None</span>')
    expect(html).toContain('>Not picked</span>')
    expect(html).not.toMatch(/data-was="true"[^>]*>(?:(?!data-slot).)*(None|Not picked)</)
    expect(html).toMatch(/data-tone="live" data-picked="true"[^>]*><svg[^>]*lucide-globe[^>]*>.*?<\/svg><span[^>]*>Passthrough</)
    expect(html).toMatch(/data-tone="changed" data-was="true"[^>]*><svg[^>]*lucide-file-code[^>]*>.*?<\/svg><span[^>]*>dynamic</)
  })

  it('offers no expand for an admin row with nothing more to show, keeping its log ID on hover', () => {
    const reset = entry({
      kind: 'admin',
      method: undefined,
      path: undefined,
      outcome: undefined,
      request: undefined,
      response: undefined,
      trace: { adminAction: 'progress_reset', adminEndpoint: 'hello_world' },
    })
    const html = renderToStaticMarkup(<LogRow entry={reset} defaultExpanded initialDetail={reset} />)
    expect(html).not.toContain('aria-expanded="')
    expect(html).not.toContain('lucide-chevron-right')
    expect(html).toContain('title="lg_abc123"')
    expect(html).not.toContain('Copy as cURL')

    const saved = { ...reset, trace: { adminAction: 'profile_saved' as const, profileChanges: [{ field: 'displayName' as const, to: 'Gold' }] } }
    expect(renderToStaticMarkup(<LogRow entry={saved} />)).toContain('aria-expanded="false"')
  })

  it('shows a save that created the profile as a creation, with only what it was created with', () => {
    const created = entry({
      kind: 'admin',
      method: undefined,
      path: undefined,
      outcome: undefined,
      request: undefined,
      response: undefined,
      trace: {
        adminAction: 'profile_saved',
        profileCreated: true,
        profileChanges: [
          { field: 'displayName', to: 'Gold' },
          { field: 'scenario', endpoint: 'hello_world', to: 'failure' },
        ],
      },
    })
    const row = renderToStaticMarkup(<LogRow entry={created} />)
    expect(row).toContain('>profile created<')
    expect(row).not.toContain('2 changes')
    const expanded = renderToStaticMarkup(<LogRow entry={created} defaultExpanded initialDetail={created} />)
    expect(expanded).toContain('>created with<')
    expect(expanded).toContain('>Gold<')
    expect(expanded).not.toContain('Not picked')
    expect(expanded).not.toContain('>None<')
    expect(expanded).not.toContain('aria-label="changed to"')
  })

  it('shows the decision trace and payloads when expanded', () => {
    const full = entry()
    const html = renderToStaticMarkup(
      <LogRow
        entry={full}
        scenarioLabels={{
          'hello-system/hello_world/failure': 'Failure',
        }}
        defaultExpanded
        initialDetail={full}
      />,
    )
    expect(html).toContain('$.accountID')
    expect(html).toContain('>Failure<')
    expect(kvRow(html, 'Scenario')).toContain('Failure')
    expect(kvRow(html, 'Scenario')).toContain('· sequence step 2 of 3, call 2</span>')
    expect(html).toContain(
      'title="This profile uses a scenario sequence: each call serves the next step, and the last step repeats."',
    )
    expect(html).not.toContain('<dt>source</dt>')
    expect(html).not.toContain('role="tooltip"')
    expect(kvRow(html, 'Duration')).toBe('')
    expect(html).toContain('>Response · 12 ms<')
    expect(html).not.toContain('<dt>placeholders</dt>')
    expect(html).not.toContain('{{$.customerId}}')
    expect(html).toContain('evt-1')
    expect(html).toContain('Copy as cURL')
    expect(html).toContain('lg_abc123')
  })

  it('renders direct profile resolution under Profile ID as the profile link alone, selector in its tooltip', () => {
    const full = entry()
    const direct = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )
    // The key names a catalog object, so the user icon leads it.
    expect(direct).toMatch(/<dt[^>]*><svg[^>]*lucide-user-round[^>]*>.*?<\/svg>Profile ID<\/dt>/)
    const profileIdRow = kvRow(direct, 'Profile ID')
    expect(profileIdRow).toMatch(/<a [^>]*title="\$\.accountID"[^>]*>customer-123<\/a>/)
    expect(profileIdRow).toContain('href="/profiles/customer-123"')
    expect(profileIdRow).not.toContain('>$.accountID<')
    expect(profileIdRow).not.toContain('resolved to')
  })

  it('puts a named capture selector in the captured pill tooltip, verbatim', () => {
    const full = entry({
      trace: {
        profileResolution: { selector: '$.accountID', value: 'customer-123', via: 'direct' },
        scenario: 'default',
        scenarioSource: 'implicit',
        captures: [{ namespace: 'account', key: '00171001' }],
      },
    })
    const html = renderToStaticMarkup(
      <LogRow
        entry={full}
        captureSelectorLabels={{ 'hello-system/hello_world/account': 'path:accountId' }}
        defaultExpanded
        initialDetail={full}
      />,
    )
    const captured = kvRow(html, 'Captured')
    expect(captured).toMatch(/data-slot="pair"[^>]*title="path:accountId"/)
    expect(captured).not.toContain('>path<')
    expect(captured).not.toContain('>accountId<')
    expect(captured).toContain('>account</span>')
    expect(captured).toContain('>00171001</span>')
  })

  it('renders mapped profile resolution under Profile ID', () => {
    const full = entry({
      trace: {
        profileResolution: {
          selector: 'profileKey:order-id:$.orderId',
          value: 'evt-91',
          via: { namespace: 'order-id', key: 'evt-91' },
        },
        scenario: 'default',
        scenarioSource: 'implicit',
      },
    })
    const mapped = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )
    const profileIdRow = kvRow(mapped, 'Profile ID')
    // The captured key as a Pair (selector on hover), then the profile it resolved to.
    expect(profileIdRow).toMatch(/data-slot="pair"[^>]*title="profileKey:order-id:\$\.orderId"/)
    expect(profileIdRow).not.toContain('>profileKey<')
    expect(profileIdRow).not.toContain('>$.orderId<')
    expect(profileIdRow).toContain('>order-id</span>')
    expect(profileIdRow).toContain('>evt-91</span>')
    expect(profileIdRow).toContain('aria-label="resolved to"')
    expect(profileIdRow).toMatch(/href="\/profiles\/customer-123"[^>]*>customer-123<\/a>/)
    expect(profileIdRow.indexOf('evt-91')).toBeLessThan(profileIdRow.indexOf('resolved to'))
  })

  it('names the scenario on a Scenario row, with a short reason and where to change it', () => {
    const direct = { selector: '$.accountID', value: 'customer-123', via: 'direct' } as const
    const cases: Array<{
      trace: LogEntryView['trace']
      profileId?: string
      reason: string
      change: string | null
    }> = [
      { trace: { profileResolution: direct, scenario: 'failure', scenarioSource: 'pin' }, reason: 'profile&#x27;s pick', change: '/profiles/customer-123' },
      {
        trace: { profileResolution: direct, scenario: 'failure', scenarioSource: 'sequence', sequence: { step: 2, of: 3, served: 4 } },
        reason: 'sequence step 2 of 3, call 4',
        change: '/profiles/customer-123',
      },
      { trace: { profileResolution: direct, scenario: 'failure', scenarioSource: 'implicit' }, reason: 'default, nothing picked', change: '/profiles/customer-123' },
      { trace: { scenario: 'failure', scenarioSource: 'implicit' }, profileId: undefined, reason: 'default, no global pick', change: '/global-mocks' },
      { trace: { scenario: 'failure', scenarioSource: 'global' }, profileId: undefined, reason: 'global mock', change: '/global-mocks' },
      { trace: { profileResolution: direct, scenario: 'failure', scenarioSource: 'unmocked_policy' }, reason: 'no such profile, UNMOCKED_USERS', change: '/environment' },
    ]
    for (const { trace, reason, change, ...rest } of cases) {
      const full = entry({ trace, ...('profileId' in rest ? { profileId: rest.profileId } : {}) })
      const html = renderToStaticMarkup(
        <LogRow
          entry={full}
          scenarioLabels={{ 'hello-system/hello_world/failure': 'Failure' }}
          defaultExpanded
          initialDetail={full}
        />,
      )
      const row = kvRow(html, 'Scenario')
      expect(row).toContain('Failure')
      expect(row).toContain(`>· ${reason}</span>`)
      if (change) expect(row).toContain(`href="${change}"`)
      expect(html).not.toContain('Profile pick')
      expect(html).not.toContain('justify-end')
    }
  })

  it('shows an unmatched request as forwarded, with the setting that decided it', () => {
    const full = entry({ endpoint: undefined, profileId: undefined, trace: { scenarioSource: 'unmatched_policy' } })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    const row = kvRow(html, 'Scenario')
    expect(row).toContain('Passthrough')
    expect(row).toContain('>· no endpoint matched, UNMATCHED_ENDPOINTS</span>')
    expect(row).toContain('href="/environment"')
  })

  it('offers no change link for a profile that does not exist', () => {
    const full = entry({
      trace: { profileResolution: { selector: '$.id', value: 'ghost', via: 'direct' }, scenario: 'default', scenarioSource: 'unmocked_policy' },
      profileId: 'ghost',
    })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).not.toContain('href="/profiles/ghost"')
  })

  it('renders captured profile keys as a Pair, namespace then value, with the selector in its tooltip', () => {
    const full = entry({
      trace: {
        profileResolution: { selector: '$.accountID', value: 'customer-123', via: 'direct' },
        scenario: 'default',
        scenarioSource: 'implicit',
        captures: [{ namespace: 'order-id', key: '<orderId>' }],
      },
    })
    const html = renderToStaticMarkup(
      <LogRow
        entry={full}
        captureSelectorLabels={{
          'hello-system/hello_world/order-id': '$.orderId',
        }}
        defaultExpanded
        initialDetail={full}
      />,
    )
    const capturedRow = kvRow(html, 'Captured')
    expect(capturedRow).toMatch(/data-slot="pair"[^>]*title="\$\.orderId"/)
    expect(capturedRow).not.toContain('>$.orderId<')
    expect(capturedRow.indexOf('>order-id</span>')).toBeGreaterThan(-1)
    expect(capturedRow.indexOf('>order-id</span>')).toBeLessThan(capturedRow.indexOf('>&lt;orderId&gt;</span>'))
    expect(capturedRow).not.toContain('order-id:&lt;orderId&gt;')
  })

  it('renders passthrough timing with total and upstream duration in the body', () => {
    const full = entry({
      durationMs: 52,
      trace: {
        scenario: 'real',
        scenarioSource: 'unmocked_policy',
        upstream: { url: 'https://upstream.example/path', status: 200, durationMs: 48 },
      },
    })
    const html = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )
    expect(html).not.toContain('>52 ms</span></button>')
    expect(kvRow(html, 'Timing')).toBe('')
    expect(html).toContain('>Response · total 52 ms · upstream 48 ms<')
  })

  it('renders upstream as metadata with the base URL only', () => {
    const full = entry({
      response: { status: 401, headers: {}, body: {}, truncated: false },
      trace: {
        scenario: 'real',
        scenarioSource: 'unmocked_policy',
        upstream: {
          url: 'https://upstream.example/v1/members/customer-123/accounts?expand=true',
          status: 401,
          durationMs: 48,
        },
      },
    })
    const html = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )

    expect(kvRow(html, 'Upstream')).toBe('https://upstream.example')
    expect(html).not.toContain('https://upstream.example/v1/members/customer-123/accounts')
    expect(html).not.toContain('→ 401')
  })

  it("lists each side's headers as Key-value rows, names in their own spelling, before its body", () => {
    const full = entry({
      response: { status: 200, headers: { 'x-mock-scenario': 'failure' }, body: { ok: true }, truncated: false },
    })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    const request = html.match(/<dl[^>]*aria-label="Request headers">(.*?)<\/dl>/)?.[1] ?? ''
    expect(kvRow(request, 'content-type')).toBe('application/json')
    const response = html.match(/<dl[^>]*aria-label="Response headers">(.*?)<\/dl>/)?.[1] ?? ''
    expect(kvRow(response, 'x-mock-scenario')).toBe('failure')
    expect(html.indexOf('aria-label="Request headers"')).toBeLessThan(html.indexOf('evt-1'))
  })

  it('shows a side with no headers and no body not at all', () => {
    const full = entry({ request: { headers: {}, body: undefined, truncated: false } })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).not.toContain('>Request<')
    expect(html).toContain('>Response · 12 ms<')
  })

  it('draws a logged body as written, never marking {{…}} as a placeholder', () => {
    const full = entry({ request: { headers: {}, body: 'hello {{name}}', truncated: false } })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('hello {{name}}')
    expect(html).not.toContain('data-placeholder')
  })

  it('keeps the icon of a Passthrough or resolver step in a sequence, beside its number', () => {
    const seq = entry({
      kind: 'admin',
      method: undefined,
      path: undefined,
      outcome: undefined,
      request: undefined,
      response: undefined,
      trace: {
        adminAction: 'profile_saved',
        profileChanges: [{ field: 'scenario', endpoint: 'hello_world', to: ['real', 'dynamic', 'failure'] }],
      },
    })
    const html = renderToStaticMarkup(
      <LogRow entry={seq} resolverScenarios={['hello-system/hello_world/dynamic']} defaultExpanded initialDetail={seq} />,
    )
    expect(html).toMatch(/>1<\/span><svg[^>]*lucide-globe/)
    expect(html).toMatch(/>2<\/span><svg[^>]*lucide-file-code/)
    expect(html).toMatch(/>3<\/span><span[^>]*>failure</)
  })

  it('flags truncated payloads', () => {
    const full = entry({
      request: { headers: {}, body: 'xxxx', truncated: true },
    })
    const html = renderToStaticMarkup(
      <LogRow entry={full} defaultExpanded initialDetail={full} />,
    )
    expect(html).toContain('truncated')
  })

  it('shows the caller trace ID on a Trace row when the request carried one', () => {
    const full = entry({ traceId: '0af7651916cd43dd8448eb211c80319c' })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('lg_abc123')
    expect(kvRow(html, 'Trace')).toMatch(/title="Trace ID from the caller[^"]*">0af7651916cd43dd8448eb211c80319c</)
  })

  it('shows no trace ID for an untraced request', () => {
    const full = entry()
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('lg_abc123')
    expect(kvRow(html, 'Trace')).toBe('')
  })

  it('shows a loading state when expanded without a seeded detail', () => {
    const html = renderToStaticMarkup(<LogRow entry={entry()} defaultExpanded />)
    expect(html).toContain('aria-expanded="true"')
    // The ruled block, still to be typed on, says what it waits for.
    expect(html).toMatch(/role="status" aria-label="Loading the entry"/)
    expect(html).not.toContain('Copy as cURL')
  })
})

describe('LogRow schema validation', () => {
  const validated = (validation: LogEntryView['trace']['validation']) =>
    entry({ trace: { ...entry().trace, validation } })

  it('marks a collapsed row with one Tag for its worst problem, with every problem on hover', () => {
    const html = renderToStaticMarkup(
      <LogRow
        entry={validated({
          request: 'failed',
          response: 'drift_warning',
          issues: { request: { list: [{ path: '/amount', message: 'must be number' }], total: 3 } },
        })}
      />,
    )
    expect(html).toMatch(/data-tone="alert"[^>]*title="Request doesn&#x27;t match the endpoint schema — 3 issues\nResponse drifted[^"]*"><svg[^>]*lucide-circle-x[^>]*>.*?<\/svg>request invalid</)
    expect(html).not.toContain('response drift<')
    expect(html).not.toContain('schema ok')
  })

  it('marks drift alone on manila with the warning triangle', () => {
    const html = renderToStaticMarkup(<LogRow entry={validated({ request: 'ok', response: 'drift_warning' })} />)
    expect(html).toMatch(/data-tone="pick"[^>]*title="Response drifted[^"]*"><svg[^>]*lucide-triangle-alert[^>]*>.*?<\/svg>response drift</)
    expect(html).not.toContain('schema ok')
  })

  it('marks a passed check with a neutral schema ok Tag, and a row never checked with nothing', () => {
    const passed = renderToStaticMarkup(<LogRow entry={validated({ request: 'ok', response: 'ok' })} />)
    expect(passed).toMatch(/data-tone="neutral"[^>]*title="Request and response match the endpoint schema"><svg[^>]*lucide-circle-check[^>]*>.*?<\/svg>schema ok</)
    const requestOnly = renderToStaticMarkup(<LogRow entry={validated({ request: 'ok' })} />)
    expect(requestOnly).toContain('title="Request matches the endpoint schema"')
    expect(renderToStaticMarkup(<LogRow entry={validated(undefined)} />)).not.toContain('endpoint schema')
  })

  it("marks each side's heading with its outcome instead of a separate validation row", () => {
    const full = validated({ request: 'ok', response: 'failed', issues: { response: { list: [], total: 2 } } })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toMatch(/data-tone="neutral"[^>]*title="Request matches the endpoint schema"><svg[^>]*lucide-circle-check[^>]*>.*?<\/svg>matches schema</)
    expect(html).toMatch(/data-tone="alert"[^>]*title="Response doesn&#x27;t match the endpoint schema — 2 issues"><svg[^>]*lucide-circle-x[^>]*>.*?<\/svg>2 schema issues</)
    // Two issues in all, none of them listed: the rest is a count.
    expect(html).toContain('+2 more issues')
    expect(html).not.toContain('>validation<')
    expect(html).not.toContain('request: ok')
  })

  it('marks a drifted side as a warning, and leaves an unchecked side unmarked', () => {
    const full = validated({ response: 'drift_warning' })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toMatch(/data-tone="pick"[^>]*title="Response drifted from the endpoint schema — a warning only, nothing was blocked"><svg[^>]*lucide-triangle-alert[^>]*>.*?<\/svg>drift</)
    expect(html).toContain('>A warning only. Nothing was blocked.<')
    expect(html).not.toContain('title="Request')
  })

  it("keeps a bodiless request's heading when its query or headers failed validation", () => {
    const full = entry({
      request: { headers: {}, body: undefined, truncated: false },
      trace: {
        validation: {
          request: 'failed',
          issues: { request: { list: [{ path: 'query/limit', message: 'must be <= 100' }], total: 1 } },
        },
      },
    })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('title="Request doesn&#x27;t match the endpoint schema — 1 issue"')
    expect(html).toContain('must be &lt;= 100')
    expect(html).toContain('No body.')
  })

  it('renders the issues, splitting parameter paths from body pointers', () => {
    const full = validated({
      request: 'failed',
      issues: {
        request: {
          list: [
            { path: 'query/limit', message: 'must be <= 100' },
            { path: '/amount', message: 'must be number' },
          ],
          total: 2,
        },
      },
    })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('must be &lt;= 100')
    expect(html).toContain('must be number')
    // A location-prefixed parameter path splits into its own segment; a body
    // JSON pointer stays whole.
    expect(html).toContain('>query<')
    expect(html).toContain('>limit<')
    expect(html).toContain('>/amount<')
    expect(html).not.toContain('more issue')
  })

  it('says how many issues were dropped past the trace cap', () => {
    const full = validated({
      response: 'drift_warning',
      issues: { response: { list: [{ path: '/a', message: 'nope' }], total: 21 } },
    })
    const html = renderToStaticMarkup(<LogRow entry={full} defaultExpanded initialDetail={full} />)
    expect(html).toContain('+20 more issues')
  })

  it("lists each side's issues under that side's own heading", () => {
    const both = validated({
      request: 'failed',
      response: 'drift_warning',
      issues: {
        request: { list: [{ path: '/a', message: 'bad request' }], total: 1 },
        response: { list: [{ path: '/b', message: 'bad response' }], total: 1 },
      },
    })
    const html = renderToStaticMarkup(<LogRow entry={both} defaultExpanded initialDetail={both} />)
    const requestHeading = html.indexOf('>Request<')
    const responseHeading = html.indexOf('>Response · ')
    expect(requestHeading).toBeLessThan(html.indexOf('bad request'))
    expect(html.indexOf('bad request')).toBeLessThan(responseHeading)
    expect(responseHeading).toBeLessThan(html.indexOf('bad response'))
  })
})

describe('LogDayDivider', () => {
  it('dates the first entry of each day in the given zone, and nothing in between', () => {
    const late = entry({ ts: '2026-07-07T23:30:00.000Z' })
    const early = entry({ ts: '2026-07-07T01:00:00.000Z' })
    expect(renderToStaticMarkup(<LogDayDivider entry={late} previous={undefined} />)).toMatch(
      /<tr data-slot="table-divider"[^>]*><td colSpan="7"[^>]*><span data-slot="tab"[^>]*>2026-07-07</,
    )
    expect(renderToStaticMarkup(<LogDayDivider entry={early} previous={late} />)).toBe('')
    // 23:30 UTC is already the 8th in Tokyo, 01:00 UTC is still the 7th's morning there.
    expect(renderToStaticMarkup(<LogDayDivider entry={early} previous={late} timeZone="Asia/Tokyo" />)).toContain(
      '>2026-07-07<',
    )
  })
})
