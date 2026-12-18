import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Catalog } from '../../src/lib/catalog/types'
import type { GlobalMockScenario } from '../../src/lib/profiles/store'
import { GlobalMocksForm } from '../../src/app/(ui)/global-mocks/GlobalMocksForm'

const catalog: Catalog = {
  systems: [
    {
      displayName: 'Hello System',
      slug: 'hello-system',
      baseUrlEnv: 'HELLO_SYSTEM_URL',
      port: 4001,
      endpoints: [
        {
          slug: 'oauth_token',
          displayName: 'OAuth Token',
          method: 'POST',
          path: '/oauth/token',
          mockType: 'global',
          scenarios: { default: { displayName: 'Token' }, expired: { displayName: 'Expired' }, dynamic: { displayName: 'dynamic' } },
          resolverScenarios: ['dynamic'],
        },
      ],
    },
  ],
}

function selection(scenario: string): GlobalMockScenario {
  return {
    system: 'hello-system',
    endpoint: 'oauth_token',
    scenario,
    createdAt: new Date(),
    modifiedAt: new Date(),
  }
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

function text(html: string): string {
  return html.replace(/<[^>]*>/g, '')
}

function render(selections: GlobalMockScenario[]): string {
  return renderToStaticMarkup(
    <GlobalMocksForm
      catalog={catalog}
      selections={selections}
      passthroughAsDefault={false}
      env={{ HELLO_SYSTEM_URL: 'http://localhost' }}
    />,
  )
}

describe('GlobalMocksForm reset dynamic history button', () => {
  // These cover the first paint, where the picked scenario is still the
  // effective one (stored ?? implicit). Picking a different scenario re-gates
  // the button live inside GlobalScenarioConfig; the rule it applies is
  // `involvesResolver`, unit-tested in tests/lib/scenarios.test.ts.
  it('shows the reset button when the saved selection is resolver-backed', () => {
    expect(render([selection('dynamic')])).toContain('Reset resolver history')
  })

  it('hides the reset button when the saved selection is not resolver-backed', () => {
    expect(render([selection('expired')])).not.toContain('Reset resolver history')
  })

  it('hides the reset button when there is no saved selection', () => {
    expect(render([])).not.toContain('Reset resolver history')
  })

  it('shows the reset button for an unpinned resolver-backed default (implicit selection)', () => {
    // A GLOBAL endpoint whose `default` is resolver-backed (default.ts, Model A)
    // and left unpinned: saving the implicit `default` stores no row, yet the
    // resolver runs and accumulates history under slug `default`. The reset
    // button must gate on the EFFECTIVE selection (stored ?? implicit), not on
    // whether a row was persisted — matching the profile surface.
    const defaultResolverCatalog: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [
            {
              ...catalog.systems[0].endpoints[0],
              scenarios: { default: { displayName: 'Token' }, expired: { displayName: 'Expired' } },
              resolverScenarios: ['default'],
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(
      <GlobalMocksForm
        catalog={defaultResolverCatalog}
        selections={[]}
        passthroughAsDefault={false}
        env={{ HELLO_SYSTEM_URL: 'http://localhost' }}
      />,
    )
    expect(html).toContain('Reset resolver history')
  })

  it('marks resolver-backed scenarios with a code icon, scoped to that slug', () => {
    const html = render([selection('dynamic')])
    // Exactly one icon — only the resolver-backed slug ("dynamic") carries it,
    // not every option (guards against a flipped/`length > 0` condition).
    const badges = html.match(/aria-label="Resolved by code at request time"/g)
    expect(badges).toHaveLength(1)
    // The icon fills the slot on the resolver-backed option ("dynamic")…
    const resolverChip = chipForValue(html, 'dynamic')
    expect(resolverChip).toContain('aria-label="Resolved by code at request time"')
    expect(resolverChip).toContain('>dynamic<')
    // …and NOT on the fixture-backed options ("Token", "Expired"), which keep
    // their punched hole.
    expect(chipForValue(html, 'default')).not.toContain('aria-label="Resolved by code at request time"')
    expect(chipForValue(html, 'default')).toContain('data-slot="choice-hole"')
    expect(chipForValue(html, 'expired')).not.toContain('aria-label="Resolved by code at request time"')
    expect(chipForValue(html, 'expired')).toContain('data-slot="choice-hole"')
  })
})

describe('GlobalMocksForm scenario field name', () => {
  it('keeps the endpoint-scoped radio name saveGlobalMocks reads', () => {
    // The picker is rendered through a client island now; losing the field name
    // would silently stop the form saving that endpoint at all.
    const html = render([])
    expect(html).toContain('name="scenario:hello-system:oauth_token"')
  })
})

describe('GlobalMocksForm catalog link', () => {
  it('links each endpoint card to its catalog page', () => {
    const html = render([])
    expect(html).toContain('href="/catalog/hello-system/oauth_token"')
    expect(html).toContain('View in catalog')
  })

  it('draws each global endpoint as a block with no mode tabs and no global stamp', () => {
    const html = render([])
    expect(html).toContain('data-slot="endpoint-block"')
    // Every endpoint on this page is global, so the stamp would say nothing.
    expect(html).not.toMatch(/data-slot="stamp"[^>]*>global</)
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('>Sequence<')
  })

  it('keeps the link when the reset button also renders', () => {
    const html = render([selection('dynamic')])
    expect(html).toContain('Reset resolver history')
    expect(html).toContain('View in catalog')
  })
})

describe('GlobalMocksForm client certificate warning', () => {
  const mtlsCatalog: Catalog = {
    systems: [
      {
        ...catalog.systems[0],
        clientCertEnv: 'HELLO_CLIENT_CERT',
        clientKeyEnv: 'HELLO_CLIENT_KEY',
      },
    ],
  }

  function renderMtls(env: Record<string, string>): string {
    return renderToStaticMarkup(
      <GlobalMocksForm
        catalog={mtlsCatalog}
        selections={[selection('real')]}
        passthroughAsDefault={false}
        env={{ HELLO_SYSTEM_URL: 'http://localhost', ...env }}
      />,
    )
  }

  it('warns when passthrough is selected and the client certificate vars are unset', () => {
    expect(text(renderMtls({}))).toContain('HELLO_CLIENT_CERT and HELLO_CLIENT_KEY are not set')
    expect(text(renderMtls({ HELLO_CLIENT_CERT: 'pem' }))).toContain('HELLO_CLIENT_KEY is not set')
  })

  it('flags an unusable client certificate without rendering the PEM', () => {
    const html = renderMtls({ HELLO_CLIENT_CERT: 'not-a-cert-body', HELLO_CLIENT_KEY: 'pem' })
    expect(html).toContain('client certificate is unusable')
    expect(html).toContain('HELLO_CLIENT_CERT does not hold a PEM certificate')
    expect(html).not.toContain('not-a-cert-body')
  })

  it('does not flag a usable client certificate', () => {
    const dir = path.join(__dirname, '../testdata/mtls')
    const html = renderMtls({
      HELLO_CLIENT_CERT: fs.readFileSync(path.join(dir, 'client.crt'), 'utf8'),
      HELLO_CLIENT_KEY: fs.readFileSync(path.join(dir, 'client.key'), 'utf8'),
    })
    expect(html).not.toContain('unusable')
    expect(html).not.toContain('not set')
  })
})

describe('GlobalMocksForm page', () => {
  it('puts the one Save in the page head, submitting the form by id', () => {
    const html = render([])
    const head = html.slice(html.indexOf('data-slot="page-head"'), html.indexOf('<form'))
    expect(head).toMatch(/<button[^>]*type="submit"[^>]*form="global-mocks-form"[^>]*>.*Save global mocks<\/button>/)
    expect(html).toContain('<form id="global-mocks-form"')
    expect(html.match(/type="submit"/g)).toHaveLength(1)
    expect(text(head)).toContain('1 endpoint')
  })

  it('files each endpoint under its system divider', () => {
    const html = render([])
    expect(html).toMatch(/data-slot="divider"[^>]*>.*Hello System.*:4001 · 1 endpoint/)
  })

  it('warns about orphaned selections in a warning note under the head', () => {
    const orphan = { ...selection('default'), system: 'gone', endpoint: 'gone' }
    const html = render([orphan, { ...orphan, endpoint: 'also-gone' }])
    expect(html).toMatch(/data-slot="note" data-kind="warning"[^>]*role="alert"/)
    expect(text(html)).toContain('2 saved global selections no longer match a global catalog endpoint.')
    expect(text(render([orphan]))).toContain('1 saved global selection no longer matches')
  })

  it('shows the empty state and no Save when the catalog has no global endpoints', () => {
    const html = renderToStaticMarkup(
      <GlobalMocksForm catalog={{ systems: [] }} selections={[]} passthroughAsDefault={false} env={{}} />,
    )
    expect(html).toContain('data-slot="empty-state"')
    expect(text(html)).toContain('No global endpoints defined in the catalog.')
    expect(html).not.toContain('Save global mocks')
  })
})

describe('GlobalMocksForm passthrough', () => {
  const titleLine = (html: string) => html.slice(html.indexOf('<h3'), html.indexOf('</h3>'))

  it('stamps the title line live when Passthrough is picked, not beside the picker', () => {
    const html = render([selection('real')])
    expect(titleLine(html)).toMatch(/data-slot="stamp"[^>]*>live</)
    expect(html.match(/data-slot="stamp"/g)).toHaveLength(1)
  })

  it('carries no live stamp on a mock', () => {
    expect(render([selection('expired')])).not.toContain('data-slot="stamp"')
  })

  it('names the missing base URL variable above the picker and keeps the chip alert icon', () => {
    const html = renderToStaticMarkup(
      <GlobalMocksForm catalog={catalog} selections={[selection('real')]} passthroughAsDefault={false} env={{}} />,
    )
    const alert = html.slice(html.indexOf('data-slot="inline-alert"'), html.indexOf('role="radiogroup"'))
    expect(alert).toContain('<code')
    expect(text(alert)).toContain('Passthrough is selected, but HELLO_SYSTEM_URL is not set.')
    expect(chipForValue(html, 'real')).toContain('aria-label="HELLO_SYSTEM_URL is not set"')
  })
})

describe('GlobalMocksForm stale pick', () => {
  it('tags the title line stale, names the slug above the picker and keeps the dashed chip', () => {
    const html = render([selection('raised-limits')])
    expect(html.slice(html.indexOf('<h3'), html.indexOf('</h3>'))).toMatch(/data-slot="tag"[^>]*>.*stale/)
    expect(text(html)).toContain('The saved pick raised-limits is no longer in the catalog. Pick a scenario and save.')
    expect(html).toMatch(/<label data-stale="true"[^>]*title="No longer in the catalog"/)
    expect(html).toMatch(/<button[^>]*form="global-mocks-form"(?![^>]*disabled)[^>]*>/)
  })
})

describe('GlobalMocksForm systems', () => {
  it('rules off every system but the last one before the next divider', () => {
    const twoSystems: Catalog = {
      systems: [catalog.systems[0], { ...catalog.systems[0], slug: 'other', displayName: 'Other' }],
    }
    const html = renderToStaticMarkup(
      <GlobalMocksForm catalog={twoSystems} selections={[]} passthroughAsDefault={false} env={{}} />,
    )
    const blocks = html.match(/data-slot="endpoint-block" class="[^"]*"/g) ?? []
    expect(blocks).toHaveLength(2)
    expect(blocks[0]).toContain('last:border-b ')
    expect(blocks[1]).not.toContain('last:border-b ')
  })
})
