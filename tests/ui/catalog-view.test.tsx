import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Catalog } from '../../src/lib/catalog/types'
import { CatalogView } from '../../src/app/(ui)/catalog/CatalogView'

const catalog: Catalog = {
  systems: [
    {
      displayName: 'Hello System',
      slug: 'hello-system',
      baseUrlEnv: 'HELLO_SYSTEM_URL',
      port: 4001,
      endpoints: [
        {
          slug: 'hello_world',
          displayName: 'Hello World',
          method: 'POST',
          path: '/hello/world',
          profileIdSelector: '$.customerId',
          scenarios: { default: { displayName: 'Hello success' }, failure: { displayName: 'Hello failure' } },
          resolverScenarios: [],
        },
      ],
    },
  ],
}

const env = { HELLO_SYSTEM_URL: 'http://upstream.test' }

describe('CatalogView', () => {
  it('renders each endpoint with method, path, and display name', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('Hello System')
    expect(html).toContain('POST')
    expect(html).toContain('/hello/world')
    expect(html).toContain('Hello World')
  })

  it('links to the endpoint detail page using the system slug', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('href="/catalog/hello-system/hello_world"')
  })

  it('shows the default scenario label and scenario count', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('Hello success')
    expect(html).toContain('2')
  })

  it('always appends "+ passthrough" to the scenario count', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('+ passthrough')
  })

  it('renders global endpoints in the catalog listing', () => {
    const withGlobal: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [
            ...catalog.systems[0].endpoints,
            {
              slug: 'oauth_token',
              displayName: 'OAuth Token',
              method: 'POST',
              path: '/oauth/token',
              mockType: 'global',
              scenarios: { default: { displayName: 'Token issued' } },
              resolverScenarios: [],
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(
      <CatalogView catalog={withGlobal} env={env} passthroughAsDefault={false} />,
    )
    expect(html).toContain('OAuth Token')
    expect(html).toMatch(/data-slot="stamp" data-color="blue"[^>]*>global</)
  })

  it('resolves the base URL env to its value', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('http://upstream.test')
  })

  describe('systems', () => {
    const twoSystems: Catalog = {
      systems: [
        catalog.systems[0],
        {
          displayName: 'Payments Gateway',
          slug: 'payments-gateway',
          baseUrlEnv: 'PAYMENTS_GATEWAY_URL',
          port: 4002,
          clientCertEnv: 'PAYMENTS_CERT',
          clientKeyEnv: 'PAYMENTS_KEY',
          endpoints: [
            {
              slug: 'authorize',
              displayName: 'Authorize Payment',
              method: 'POST',
              path: '/payments/authorize',
              scenarios: { default: { displayName: 'Approved' } },
              resolverScenarios: [],
            },
          ],
        },
      ],
    }
    const twoEnv = { HELLO_SYSTEM_URL: 'http://upstream.test', PAYMENTS_GATEWAY_URL: 'https://payments.test' }

    function render(env: Record<string, string> = twoEnv): string {
      return renderToStaticMarkup(
        <CatalogView catalog={twoSystems} env={env} passthroughAsDefault={false} />,
      )
    }

    it('lists the endpoints of every system, each system with an anchor', () => {
      const html = render()
      expect(html).toContain('2 systems · 2 endpoints')
      const order = ['<section id="hello-system"', 'Hello World', '<section id="payments-gateway"', 'Authorize Payment'].map(
        (s) => html.indexOf(s),
      )
      expect(order[0]).toBeGreaterThan(-1)
      expect(order).toEqual([...order].sort((a, b) => a - b))
    })

    it('files each system under a divider with its port, base URL and endpoint count', () => {
      const dividers = render().split('data-slot="divider"').slice(1)
      expect(dividers).toHaveLength(2)
      expect(dividers[0]).toMatch(/data-slot="tab"[^>]*>Hello System</)
      expect(dividers[0]).toContain(':4001 → http://upstream.test')
      expect(dividers[0]).toContain('>1 endpoint<')
      expect(dividers[1]).toMatch(/data-slot="tab"[^>]*>Payments Gateway</)
      expect(dividers[1]).toContain(':4002 → https://payments.test')
    })

    it('marks only a system that presents a client certificate', () => {
      const dividers = render().split('data-slot="divider"').slice(1)
      expect(dividers[0]).not.toContain('Presents a client certificate when forwarding')
      expect(dividers[1]).toContain('Presents a client certificate when forwarding')
    })

    it('names the missing base URL env var under the system it belongs to', () => {
      const html = render({ HELLO_SYSTEM_URL: 'http://upstream.test' })
      expect(html).not.toContain('HELLO_SYSTEM_URL')
      expect(html.indexOf('PAYMENTS_GATEWAY_URL')).toBeGreaterThan(html.indexOf('<section id="payments-gateway"'))
      expect(html).toMatch(/<a [^>]*>How passthrough works<\/a>/)
    })
  })

  it('renders an empty state when there are no endpoints', () => {
    const html = renderToStaticMarkup(
      <CatalogView catalog={{ systems: [] }} env={env} passthroughAsDefault={false} />,
    )
    expect(html).toContain('No endpoints')
  })

  it('does not show a schema-verified badge for endpoints without a schema', () => {
    const html = renderToStaticMarkup(<CatalogView catalog={catalog} env={env} passthroughAsDefault={false} />)
    expect(html).not.toContain('schema verified')
  })

  it('shows a schema-verified badge for endpoints that declare a schema', () => {
    const withSchema: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [{ ...catalog.systems[0].endpoints[0], schema: { responses: {} } }],
        },
      ],
    }
    const html = renderToStaticMarkup(<CatalogView catalog={withSchema} env={env} passthroughAsDefault={false} />)
    expect(html).toContain('schema verified')
  })
})
