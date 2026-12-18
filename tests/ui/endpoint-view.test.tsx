import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Catalog, EndpointDef, SystemDef } from '../../src/lib/catalog/types'
import type { ScenarioView } from '../../src/app/(ui)/catalog/scenario-view'
import { EndpointView } from '../../src/app/(ui)/catalog/EndpointView'

const system: SystemDef = {
  displayName: 'Hello System',
  slug: 'hello-system',
  baseUrlEnv: 'HELLO_SYSTEM_URL',
  port: 4001,
  endpoints: [],
}

const endpoint: EndpointDef = {
  slug: 'hello_world',
  displayName: 'Hello World',
  method: 'POST',
  path: '/hello/world',
  profileIdSelector: '$.customerId',
  scenarios: { default: { displayName: 'Hello success' } },
  resolverScenarios: [],
}

const fixtureJson = JSON.stringify(
  {
    description: 'Accept Policy',
    status: 200,
    headers: {
      'content-type': 'application/json',
    },
    body: {
      'transaction-results': {
        'recommendation-code': 'ACCEPT_POLICY',
        'total-score': 0,
        'rules-tripped': '',
      },
    },
  },
  null,
  2,
)

function fixtureJsonWithStatus(status: number): string {
  return JSON.stringify(
    {
      description: `Status ${status}`,
      status,
      headers: {},
      body: { ok: true },
    },
    null,
    2,
  )
}

// Stand-in for the real shiki output (tested against the real highlighter in
// scenario-view.test.ts) — just needs to be identifiable in the rendered markup.
function fixtureHtml(marker: string): string {
  return `<pre class="shiki card-catalog"><code>${marker}</code></pre>`
}

const scenarios: ScenarioView[] = [
  {
    slug: 'accept_policy',
    displayName: 'Accept Policy',
    isDefault: true,
    kind: 'fixture',
    json: fixtureJson,
    html: fixtureHtml('accept-policy-body'),
  },
  { slug: 'real', displayName: 'Passthrough', isDefault: false, kind: 'passthrough', baseUrlEnv: 'HELLO_SYSTEM_URL', url: 'http://upstream.test' },
]

function view({
  endpoint: ep = endpoint,
  scenarios: sc = scenarios,
  baseUrl = 'http://upstream.test' as string | null,
  showBaseUrl = true,
  catalog,
}: {
  endpoint?: EndpointDef
  scenarios?: ScenarioView[]
  baseUrl?: string | null
  showBaseUrl?: boolean
  catalog?: Catalog
} = {}): string {
  const cat: Catalog = catalog ?? { systems: [{ ...system, endpoints: [ep] }] }
  return renderToStaticMarkup(
    <EndpointView
      system={system}
      endpoint={ep}
      scenarios={sc}
      baseUrl={baseUrl}
      showBaseUrl={showBaseUrl}
      catalog={cat}
    />,
  )
}

function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

describe('EndpointView', () => {
  it('links back to the catalog with this system selected', () => {
    expect(view()).toContain('href="/catalog?system=hello-system"')
  })

  it('states the endpoint facts as key-value rows with the fixed icons', () => {
    const html = view()
    const text = visibleText(html)
    expect(html).toContain('/hello/world')
    expect(html).toMatch(/<dl[^>]*data-slot="key-value"[^>]*aria-label="Endpoint configuration"/)
    expect(html).toMatch(/<dt[^>]*><svg[^>]*lucide-server[^>]*>.*?<\/svg>System<\/dt>/)
    expect(html).toMatch(/<dt[^>]*><svg[^>]*lucide-user-round[^>]*>.*?<\/svg>Profile<\/dt>/)
    expect(text).toContain('System Hello System http://upstream.test')
    expect(text).toContain('Profile $.customerId read from the request body')
    expect(html).toMatch(/data-tone="outline"[^>]*>\$\.customerId</)
  })

  it('puts the system name on the page tab and the endpoint in the one h1', () => {
    const html = view()
    expect(html).toMatch(/data-slot="tab"[^>]*>Hello System</)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(visibleText(html.slice(html.indexOf('<h1'), html.indexOf('</h1>')))).toBe(
      'POST /hello/world Hello World',
    )
    expect(visibleText(html)).toContain('Copy as cURL')
  })

  it('renders profile key captures for data-collection endpoints', () => {
    const collectingEndpoint: EndpointDef = {
      ...endpoint,
      profileIdSelector: '$.customer.customerId',
      captureProfileKeys: [{ namespace: 'order-id', keySelector: '$.orderId' }],
    }
    const html = view({ endpoint: collectingEndpoint })

    expect(html).toMatch(/<dt[^>]*><svg[^>]*lucide-save[^>]*>.*?<\/svg><span title="Stores each key[^"]*">Captures<\/span><\/dt>/)
    expect(html).toMatch(/data-tone="pick"[^>]*>order-id</)
    expect(visibleText(html)).toMatch(/Captures order-id .* from \$\.orderId/)
  })

  it('stacks multiple captures as one flow per line', () => {
    const collectingEndpoint: EndpointDef = {
      ...endpoint,
      profileIdSelector: '$.customer.customerId',
      captureProfileKeys: [
        { namespace: 'order-id', keySelector: '$.orderId' },
        { namespace: 'shipment-id', keySelector: '$.shipmentId' },
      ],
    }
    const html = view({ endpoint: collectingEndpoint })
    const text = visibleText(html)

    expect(text).toMatch(/order-id .* from \$\.orderId read from the request body shipment-id/)
    expect(text).toMatch(/shipment-id .* from \$\.shipmentId read from the request body/)
  })

  it('renders key-resolved profile selectors as the key "from" its selector', () => {
    const mappedEndpoint: EndpointDef = {
      ...endpoint,
      profileIdSelector: 'profileKey:event-id:$.eventID',
    }
    const html = view({ endpoint: mappedEndpoint })
    const text = visibleText(html)

    expect(html).toMatch(/data-tone="pick"[^>]*>event-id</)
    expect(html).toContain('title="Profile resolved via a previously captured key"')
    expect(text).toMatch(/Profile via event-id .* this endpoint from \$\.eventID/)
    expect(text).toContain('Needs a mapping captured by an earlier call')
  })

  it('cross-references namespace usage in a hoverable popover', () => {
    const capturer: EndpointDef = {
      ...endpoint,
      slug: 'capture_ep',
      displayName: 'Capture Endpoint',
      profileIdSelector: '$.accountId',
      captureProfileKeys: [{ namespace: 'event-id', keySelector: '$.eventID' }],
    }
    const resolver: EndpointDef = {
      ...endpoint,
      slug: 'resolve_ep',
      displayName: 'Resolve Endpoint',
      profileIdSelector: 'profileKey:event-id:$.eventID',
    }
    const catalog: Catalog = { systems: [{ ...system, endpoints: [capturer, resolver] }] }
    const html = view({ endpoint: resolver, catalog })
    const text = visibleText(html)

    expect(html).toContain('role="tooltip"')
    expect(text).toContain('Correlation key event-id')
    expect(text).toContain('Captured by')
    expect(text).toContain('Capture Endpoint')
    expect(html).toContain('/catalog/hello-system/capture_ep')
    expect(text).toContain('Resolves profile for')
    expect(text).toContain('this endpoint')
    expect(html).not.toContain(`href="/catalog/hello-system/resolve_ep"`)
  })

  it('names where a path, query, header or body selector reads from', () => {
    const cases: Array<[string, string]> = [
      ['path:accountId', 'accountId read from the path'],
      ['query:customerId', 'customerId read from the query string'],
      ['header:x-customer', 'x-customer read from a header'],
      ['$.customerId', '$.customerId read from the request body'],
    ]
    for (const [selector, expected] of cases) {
      const html = view({ endpoint: { ...endpoint, profileIdSelector: selector } })
      expect(visibleText(html)).toContain(`Profile ${expected}`)
    }
  })

  it('names opaque and JWT-claim bearer profile selectors', () => {
    const opaqueHtml = view({ endpoint: { ...endpoint, profileIdSelector: 'bearer' } })
    const claimHtml = view({ endpoint: { ...endpoint, profileIdSelector: 'bearer:sub' } })

    expect(visibleText(opaqueHtml)).toContain('Profile bearer the whole bearer token')
    expect(visibleText(claimHtml)).toContain('Profile sub read from a claim of the bearer token')
  })

  it('shows the resolved base URL value in the config', () => {
    expect(view()).toContain('http://upstream.test')
  })

  it('shows an alert tag in the config when the base URL env is missing', () => {
    expect(view({ baseUrl: null, scenarios: [] })).toMatch(/data-tone="alert"[^>]*>.*?base URL not set</)
  })

  it('hides the base URL from the config when showBaseUrl is false', () => {
    const html = view({ scenarios: [], showBaseUrl: false })
    expect(html).not.toContain('http://upstream.test')
    expect(html).not.toContain('not set')
  })

  it('shows a fixture as its status tag, its headers as key-value rows and its body as a named code block', () => {
    const html = view()
    const text = visibleText(html)
    const bodyHtml = fixtureHtml('accept-policy-body')

    expect(html).toMatch(/data-tone="ok"[^>]*>HTTP 200 OK</)
    expect(html.indexOf('HTTP 200 OK')).toBeLessThan(html.indexOf(bodyHtml))
    expect(html).toMatch(/<dl[^>]*aria-label="Response headers"[^>]*><dt[^>]*>content-type<\/dt><dd[^>]*>application\/json<\/dd>/)
    expect(text).not.toContain('Status 200')
    expect(html).toMatch(/data-slot="code-block-head"[^>]*><span[^>]*>accept_policy\.json<\/span><button[^>]*aria-label="Copy accept_policy\.json"/)
    expect(html).toContain(bodyHtml)
  })

  it('names a resolver scenario by its .mjs file', () => {
    const html = view({
      scenarios: [
        { slug: 'dynamic', displayName: 'Dynamic', isDefault: false, kind: 'resolver', code: 'export default () => {}', html: fixtureHtml('resolver-code') },
      ],
    })
    expect(html).toMatch(/data-slot="code-block-head"[^>]*><span[^>]*>dynamic\.mjs<\/span>/)
    expect(html).toContain('resolver-code')
  })

  it('uses status color tones by response family', () => {
    const html = view({
      scenarios: [200, 302, 404, 500].map((status) => ({
        slug: `s${status}`,
        displayName: `Status ${status}`,
        isDefault: false,
        kind: 'fixture' as const,
        json: fixtureJsonWithStatus(status),
        html: fixtureHtml(`s${status}`),
      })),
    })

    expect(html).toMatch(/data-tone="ok"[^>]*>HTTP 200 OK</)
    expect(html).toMatch(/data-tone="pick"[^>]*>HTTP 302 Found</)
    expect(html).toMatch(/data-tone="alert"[^>]*>HTTP 404 Not Found</)
    expect(html).toMatch(/data-tone="alert"[^>]*>HTTP 500 Internal Server Error</)
  })

  it('titles each scenario with its friendly name under the Scenarios section', () => {
    const html = view()
    const text = visibleText(html)

    expect(html).toMatch(/<h2[^>]*>Scenarios<span[^>]*data-slot="count"[^>]*>1 \+ passthrough<\/span>/)
    expect(text).toContain('Accept Policy')
    expect(text).not.toContain('accept_policy ')
    expect(html.match(/<h3/g)).toHaveLength(2)
  })

  it('shows Passthrough last, collapsed, with where it forwards and the red live stamp', () => {
    const html = view()
    const passthrough = html.slice(html.lastIndexOf('<h3'))

    expect(visibleText(passthrough)).toMatch(/^Passthrough → http:\/\/upstream\.test live/)
    expect(passthrough).toMatch(/aria-expanded="false"/)
    expect(passthrough).toMatch(/data-slot="stamp" data-color="red"[^>]*>live</)
    expect(passthrough).toContain('Forwards each request to the base URL in')
  })

  it('hides where Passthrough forwards when showBaseUrl is false', () => {
    const html = view({ showBaseUrl: false })

    expect(visibleText(html)).toContain('Passthrough')
    expect(html).not.toContain('http://upstream.test')
  })

  it('collapses and expands scenarios, with bulk controls', () => {
    const html = view()

    expect(html).toContain('Expand all')
    expect(html).toContain('Collapse all')
    expect(html).toMatch(/<button[^>]*aria-expanded="true" aria-controls="scenario-0-accept_policy"/)
    expect(html).toMatch(/id="scenario-0-accept_policy"(?![^>]*hidden)/)
  })

  it('marks the default scenario with the blue default stamp', () => {
    const html = view()

    expect(html).toMatch(/data-slot="stamp" data-color="blue"[^>]*>default</)
    expect(html.indexOf('>Accept Policy<')).toBeLessThan(html.indexOf('data-color="blue"'))
    expect(html).not.toContain('lucide-check')
  })

  it('renders global endpoints with the blue global stamp and without a profile selector', () => {
    const globalEndpoint: EndpointDef = {
      slug: 'oauth_token',
      displayName: 'OAuth Token',
      method: 'POST',
      path: '/oauth/token',
      mockType: 'global',
      scenarios: { default: { displayName: 'Token' } },
      resolverScenarios: [],
    }
    const html = view({ endpoint: globalEndpoint })
    expect(html).toMatch(/data-slot="stamp" data-color="blue"[^>]*>global</)
    expect(html).not.toContain('lucide-user-round')
  })

  it('does not show a schema-verified badge when the endpoint has no schema', () => {
    expect(view()).not.toContain('schema verified')
  })

  it('shows a schema-verified badge in the title when the endpoint declares a schema', () => {
    const withSchema: EndpointDef = { ...endpoint, schema: { responses: {} } }
    const html = view({ endpoint: withSchema })
    expect(html.slice(html.indexOf('<h1'), html.indexOf('</h1>'))).toContain('schema verified')
  })
})
