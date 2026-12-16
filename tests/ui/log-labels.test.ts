import { describe, expect, it } from 'vitest'
import { logLabels } from '../../src/app/(ui)/logs/labels'
import type { Catalog } from '../../src/lib/catalog/types'

const endpoint = (slug: string, displayName: string, namespaces: string[] = []) => ({
  slug,
  displayName,
  method: 'GET',
  path: `/${slug}`,
  scenarios: { default: { displayName: `${displayName} default` }, dynamic: { displayName: 'Dynamic' } },
  resolverScenarios: ['dynamic'],
  captureProfileKeys: namespaces.map((namespace) => ({ namespace, keySelector: '$.id' })),
})

const catalog = {
  systems: [
    { slug: 'billing', displayName: 'Billing', port: 4001, endpoints: [endpoint('status', 'Invoice status', ['order-id'])] },
    { slug: 'shipping', displayName: 'Shipping', port: 4002, endpoints: [endpoint('status', 'Parcel status', ['order-id', 'parcel-id'])] },
  ],
} as unknown as Catalog

describe('logLabels', () => {
  it('keys endpoint names by system, since two systems can share an endpoint slug', () => {
    expect(logLabels(catalog).endpointLabels).toEqual({
      'billing/status': 'Invoice status',
      'shipping/status': 'Parcel status',
    })
  })

  it('lists each captured profile-key namespace once, sorted', () => {
    expect(logLabels(catalog).keyNamespaces).toEqual(['order-id', 'parcel-id'])
  })

  it("carries each endpoint's route and which scenarios a resolver serves", () => {
    const labels = logLabels(catalog)
    expect(labels.endpointRoutes['billing/status']).toEqual({ method: 'GET', path: '/status' })
    expect(labels.resolverScenarios).toEqual(['billing/status/dynamic', 'shipping/status/dynamic'])
  })
})
