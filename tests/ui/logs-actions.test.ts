import { beforeEach, describe, expect, it, vi } from 'vitest'

const countLogEntriesMock = vi.fn()
const deleteLogEntriesMock = vi.fn()
vi.mock('../../src/lib/logs/store', () => ({
  countLogEntries: (...a: unknown[]) => countLogEntriesMock(...a),
  deleteLogEntries: (...a: unknown[]) => deleteLogEntriesMock(...a),
}))
vi.mock('../../src/lib/profiles/store', () => ({ getDb: vi.fn(async () => ({})) }))
vi.mock('../../src/lib/runtime', () => ({
  getRuntime: () => ({
    catalog: {
      systems: [
        {
          slug: 'hello-system',
          displayName: 'Hello System',
          port: 4001,
          endpoints: [
            {
              slug: 'create_order',
              displayName: 'Create Order',
              method: 'POST',
              path: '/orders',
              scenarios: {},
              resolverScenarios: [],
              captureProfileKeys: [{ namespace: 'order-id', keySelector: '$.orderId' }],
            },
          ],
        },
      ],
    },
  }),
}))
const revalidatePathMock = vi.fn()
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }))

const { clearLogsAction, countLogsAction } = await import('../../src/app/ui/logs/actions')

beforeEach(() => {
  countLogEntriesMock.mockReset()
  deleteLogEntriesMock.mockReset().mockResolvedValue(3)
  revalidatePathMock.mockReset()
})

describe('countLogsAction', () => {
  it('counts what the search matches and the whole log', async () => {
    countLogEntriesMock.mockResolvedValueOnce(17).mockResolvedValueOnce(105)
    expect(await countLogsAction('status:4xx')).toEqual({ matching: 17, total: 105 })
    expect(countLogEntriesMock.mock.calls[0][1]).toMatchObject({ status: '4xx' })
    expect(countLogEntriesMock.mock.calls[1][1]).toEqual({})
  })
})

describe('clearLogsAction', () => {
  it('deletes what the search matches, reading catalog namespaces', async () => {
    expect(await clearLogsAction('matching', 'order-id:ord-42 status:4xx')).toBe(3)
    expect(deleteLogEntriesMock.mock.calls[0][1]).toMatchObject({
      status: '4xx',
      key: 'ord-42',
      keyNamespace: 'order-id',
    })
    expect(revalidatePathMock).toHaveBeenCalledWith('/ui/logs')
  })

  it('deletes everything for "all", whatever the search says', async () => {
    await clearLogsAction('all', 'status:4xx')
    expect(deleteLogEntriesMock.mock.calls[0][1]).toEqual({})
  })

  it('refuses any other scope', async () => {
    await expect(clearLogsAction('everything', '')).rejects.toThrow(/scope/)
    expect(deleteLogEntriesMock).not.toHaveBeenCalled()
  })
})
