import { describe, expect, it, vi } from 'vitest'
import CatalogPage from '../../src/app/(ui)/catalog/page'

vi.mock('../../src/lib/runtime', () => ({
  getRuntime: () => ({ catalog: { systems: [] }, passthroughAsDefault: false }),
}))

const open = (query: { system?: string }) => CatalogPage({ searchParams: Promise.resolve(query) })

describe('CatalogPage', () => {
  it('sends an old ?system= link to that system on the page', async () => {
    await expect(open({ system: 'hello-system' })).rejects.toMatchObject({
      digest: expect.stringContaining(';/catalog#hello-system;'),
    })
  })

  it('renders without a query', async () => {
    await expect(open({})).resolves.toBeTruthy()
  })
})
