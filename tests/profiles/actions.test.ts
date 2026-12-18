import { beforeEach, describe, expect, it, vi } from 'vitest'

const upsertProfileMock = vi.fn<(...args: unknown[]) => Promise<{ created: boolean }>>(
  async () => ({ created: true }),
)
const deleteProfileMock = vi.fn()
const slideProfileExpiryByIdMock = vi.fn()
const resetScenarioProgressMock = vi.fn()
const listProfileIdsMock = vi.fn(async (): Promise<string[]> => [])
const listProfilesPageMock = vi.fn()
const getProfileMock = vi.fn()
vi.mock('../../src/lib/profiles/store', () => ({
  listProfilesPage: (...args: unknown[]) => listProfilesPageMock(...args),
  getProfile: (...args: unknown[]) => getProfileMock(...args),
  listProfileIds: (...args: unknown[]) => listProfileIdsMock(...(args as [])),
  resetScenarioProgress: (...args: unknown[]) => resetScenarioProgressMock(...args),
  slideProfileExpiryById: (...args: unknown[]) => slideProfileExpiryByIdMock(...args),
  getDb: vi.fn(async () => ({})),
  upsertProfile: (...args: unknown[]) => upsertProfileMock(...args),
  deleteProfile: (...args: unknown[]) => deleteProfileMock(...args),
}))

const resetDynamicHistoryMock = vi.fn()
vi.mock('../../src/lib/dynamic/history-store', () => ({
  resetDynamicHistory: (...args: unknown[]) => resetDynamicHistoryMock(...args),
}))

const redirectMock = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`)
})
vi.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}))

const cookieSetMock = vi.fn()
vi.mock('next/headers', () => ({
  cookies: async () => ({ set: (...args: unknown[]) => cookieSetMock(...args) }),
}))

function flash(): Record<string, unknown> {
  const [name, value] = cookieSetMock.mock.calls.at(-1)!
  expect(name).toBe('mock-profile-flash')
  return JSON.parse(value)
}

const revalidatePathMock = vi.fn()
vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => revalidatePathMock(path),
}))

let passthroughAsDefault = false
vi.mock('../../src/lib/runtime', () => ({
  getRuntime: () => ({
    catalog: {
      systems: [
        {
          name: 'Hello System',
          baseUrlEnv: 'HELLO_SYSTEM_URL',
          port: 4001,
          endpoints: [
            {
              slug: 'hello_world',
              displayName: 'Hello World',
              method: 'POST',
              path: '/hello/world',
              profileIdSelector: '$.customerId',
              scenarios: { default: 'Success', failure: 'Failure' },
            },
          ],
        },
      ],
    },
    get passthroughAsDefault() {
      return passthroughAsDefault
    },
  }),
}))

const { saveProfile, loadMoreProfilesAction, findProfileByIdAction } = await import('../../src/app/(ui)/profiles/actions')
const { deleteProfileAction } = await import('../../src/app/(ui)/profiles/actions')
const { resetDynamicHistoryAction, resetScenarioProgressAction } = await import(
  '../../src/app/(ui)/profiles/actions'
)

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

beforeEach(() => {
  upsertProfileMock.mockClear()
  upsertProfileMock.mockImplementation(async () => ({ created: true }))
  cookieSetMock.mockClear()
  deleteProfileMock.mockClear()
  slideProfileExpiryByIdMock.mockClear()
  resetDynamicHistoryMock.mockClear()
  redirectMock.mockClear()
  revalidatePathMock.mockClear()
  listProfilesPageMock.mockReset()
  getProfileMock.mockReset()
  listProfileIdsMock.mockReset()
  listProfileIdsMock.mockResolvedValue([])
  passthroughAsDefault = false
})

describe('saveProfile', () => {
  it('drops a "default" pick — nothing stored for that endpoint (delta save)', async () => {
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'default' })),
    ).rejects.toThrow('REDIRECT:')
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ endpointScenarios: {} }),
      expect.anything(),
    )
  })

  it('never names a ttl or a default, so a UI save can only slide an existing expiry', async () => {
    await expect(saveProfile(formData({ profileId: 'c1' }))).rejects.toThrow('REDIRECT:')
    const [, input, options] = upsertProfileMock.mock.calls[0] as unknown[]
    expect(input).not.toHaveProperty('ttl')
    expect(options).not.toHaveProperty('defaultTtl')
  })

  it('flashes "created" for a new profile, stamped with the save time', async () => {
    await expect(saveProfile(formData({ profileId: 'c1' }))).rejects.toThrow('REDIRECT:')
    const [, , options] = upsertProfileMock.mock.calls[0] as [unknown, unknown, { now: Date }]
    expect(flash()).toEqual({ kind: 'saved', at: options.now.getTime(), profileId: 'c1', created: true })
    expect(redirectMock).toHaveBeenCalledWith('/')
  })

  it('flashes "saved" when the profile already existed', async () => {
    upsertProfileMock.mockImplementation(async () => ({ created: false }))
    await expect(saveProfile(formData({ profileId: 'c1' }))).rejects.toThrow('REDIRECT:')
    expect(flash()).toMatchObject({ kind: 'saved', profileId: 'c1', created: false })
  })

  it('stores an explicit non-default pin', async () => {
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'failure' })),
    ).rejects.toThrow('REDIRECT:')
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ endpointScenarios: { hello_world: 'failure' } }),
      expect.anything(),
    )
  })

  it('rejects an undeclared scenario name', async () => {
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'ghost' })),
    ).rejects.toThrow(/not declared/)
    expect(upsertProfileMock).not.toHaveBeenCalled()
  })

  it('stores "real" when passthrough is not the configured default', async () => {
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'real' })),
    ).rejects.toThrow('REDIRECT:')
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ endpointScenarios: { hello_world: 'real' } }),
      expect.anything(),
    )
  })

  it('drops a "real" pick when passthrough is the configured default', async () => {
    passthroughAsDefault = true
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'real' })),
    ).rejects.toThrow('REDIRECT:')
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ endpointScenarios: {} }),
      expect.anything(),
    )
  })

  it('stores "default" when passthrough is the configured default', async () => {
    passthroughAsDefault = true
    await expect(
      saveProfile(formData({ profileId: 'c1', 'scenario:hello_world': 'default' })),
    ).rejects.toThrow('REDIRECT:')
    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ endpointScenarios: { hello_world: 'default' } }),
      expect.anything(),
    )
  })

  it('uses a random UUID when profileId is missing', async () => {
    await expect(saveProfile(formData({}))).rejects.toThrow('REDIRECT:')

    expect(upsertProfileMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        profileId: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        ),
      }),
      expect.anything(),
    )
  })
})

describe('saveProfile in bulk', () => {
  function savedIds(): string[] {
    return (upsertProfileMock.mock.calls as unknown as [unknown, { profileId: string }][]).map(
      ([, input]) => input.profileId,
    )
  }

  it('creates one profile per distinct ID, sharing the display name and scenarios', async () => {
    await expect(
      saveProfile(
        formData({
          profileIds: 'c1\nc2, c3\tc1',
          displayName: 'Load test',
          'scenario:hello_world': 'failure',
        }),
      ),
    ).rejects.toThrow('REDIRECT:')
    expect(savedIds()).toEqual(['c1', 'c2', 'c3'])
    for (const [, input] of upsertProfileMock.mock.calls) {
      expect(input).toMatchObject({
        displayName: 'Load test',
        endpointScenarios: { hello_world: 'failure' },
      })
      expect(input).not.toHaveProperty('ttl')
    }
  })

  it('stamps the whole batch with one modifiedAt and reports it to the list page', async () => {
    await expect(saveProfile(formData({ profileIds: 'c1 c2' }))).rejects.toThrow('REDIRECT:')
    const stamps = (upsertProfileMock.mock.calls as unknown as [unknown, unknown, { now: Date }][]).map(
      ([, , options]) => options.now.getTime(),
    )
    expect(new Set(stamps).size).toBe(1)
    expect(redirectMock).toHaveBeenCalledWith('/')
    expect(flash()).toEqual({
      kind: 'bulk',
      at: stamps[0],
      created: 2,
      overwritten: 0,
      skipped: [],
      skippedCount: 0,
    })
  })

  it('skips IDs that already have a profile by default', async () => {
    listProfileIdsMock.mockResolvedValue(['c2'])
    await expect(saveProfile(formData({ profileIds: 'c1\nc2' }))).rejects.toThrow('REDIRECT:')
    expect(listProfileIdsMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ among: ['c1', 'c2'] }),
    )
    expect(savedIds()).toEqual(['c1'])
    expect(flash()).toMatchObject({ created: 1, overwritten: 0, skipped: ['c2'], skippedCount: 1 })
  })

  it('overwrites existing profiles when asked to', async () => {
    listProfileIdsMock.mockResolvedValue(['c2'])
    upsertProfileMock.mockImplementation(async (...args: unknown[]) => ({
      created: (args[1] as { profileId: string }).profileId !== 'c2',
    }))
    await expect(
      saveProfile(formData({ profileIds: 'c1\nc2', existing: 'overwrite' })),
    ).rejects.toThrow('REDIRECT:')
    expect(savedIds()).toEqual(['c1', 'c2'])
    expect(flash()).toMatchObject({ created: 1, overwritten: 1, skipped: [], skippedCount: 0 })
  })

  it('names at most five skipped IDs but counts them all', async () => {
    const taken = ['s1', 's2', 's3', 's4', 's5', 's6', 's7']
    listProfileIdsMock.mockResolvedValue(taken)
    await expect(saveProfile(formData({ profileIds: ['c1', ...taken].join(' ') }))).rejects.toThrow(
      'REDIRECT:',
    )
    expect(flash()).toMatchObject({ skipped: taken.slice(0, 5), skippedCount: 7 })
  })

  it('refuses an empty list rather than minting a random ID', async () => {
    await expect(saveProfile(formData({ profileIds: ' \n, ' }))).rejects.toThrow(
      /at least one profile ID/,
    )
    expect(upsertProfileMock).not.toHaveBeenCalled()
  })
})

describe('loadMoreProfilesAction', () => {
  it('loads the page after the cursor and formats its rows', async () => {
    const modifiedAt = new Date('2026-01-01T10:00:00Z')
    listProfilesPageMock.mockResolvedValueOnce({
      profiles: [{ profileId: 'c9', displayName: 'Nine', endpointScenarios: {}, createdAt: modifiedAt, modifiedAt }],
      next: { modifiedAt, profileId: 'c9' },
    })
    const page = await loadMoreProfilesAction({ modifiedAtMs: 1700, profileId: 'c8' })
    expect(listProfilesPageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ after: { modifiedAt: new Date(1700), profileId: 'c8' } }),
    )
    expect(page).toEqual({
      rows: [
        {
          profileId: 'c9',
          displayName: 'Nine',
          modified: '2026-01-01 10:00 UTC',
          modifiedAtMs: modifiedAt.getTime(),
          createdAtMs: modifiedAt.getTime(),
          expiry: null,
          lastUsed: null,
          lastUsedAt: null,
          needsUpdate: false,
        },
      ],
      next: { modifiedAtMs: modifiedAt.getTime(), profileId: 'c9' },
    })
  })

  it('keeps the search query and shows when a request last used the profile', async () => {
    const modifiedAt = new Date('2026-01-01T10:00:00Z')
    const lastUsedAt = new Date(Date.now() - 5 * 60_000)
    listProfilesPageMock.mockResolvedValueOnce({
      profiles: [{ profileId: 'c9', endpointScenarios: {}, createdAt: modifiedAt, modifiedAt, lastUsedAt }],
      next: null,
    })
    const page = await loadMoreProfilesAction({ modifiedAtMs: 1700, profileId: 'c8' }, '  gold  ')
    expect(listProfilesPageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ query: 'gold' }),
    )
    expect(page.rows[0]).toMatchObject({ lastUsed: '5m ago' })
  })

  it('rejects a malformed cursor', async () => {
    for (const bad of [null, {}, { modifiedAtMs: 'x', profileId: 'c1' }, { modifiedAtMs: 1 }]) {
      await expect(loadMoreProfilesAction(bad)).rejects.toThrow(/cursor is required/)
    }
    expect(listProfilesPageMock).not.toHaveBeenCalled()
  })
})

describe('findProfileByIdAction', () => {
  it('returns the page of a live profile whose ID is exactly the query', async () => {
    getProfileMock.mockResolvedValueOnce({ profileId: 'a b/c' })
    expect(await findProfileByIdAction(' a b/c ')).toBe('/profiles/a%20b%2Fc')
    expect(getProfileMock).toHaveBeenCalledWith(expect.anything(), 'a b/c')
  })

  it('returns null when no profile has that ID or the query is blank', async () => {
    getProfileMock.mockResolvedValueOnce(null)
    expect(await findProfileByIdAction('missing')).toBeNull()
    expect(await findProfileByIdAction('   ')).toBeNull()
    expect(await findProfileByIdAction(42)).toBeNull()
    expect(getProfileMock).toHaveBeenCalledTimes(1)
  })
})

describe('deleteProfileAction', () => {
  it('deletes a profile and redirects to the list', async () => {
    await expect(deleteProfileAction(formData({ profileId: ' c1 ' }))).rejects.toThrow(
      'REDIRECT:',
    )
    expect(deleteProfileMock).toHaveBeenCalledWith(expect.anything(), 'c1')
    expect(redirectMock).toHaveBeenCalledWith('/')
    expect(flash()).toMatchObject({ kind: 'deleted', profileId: 'c1' })
  })

  it('tells the list where the deleted row was filed', async () => {
    getProfileMock.mockResolvedValueOnce({ profileId: 'c1', modifiedAt: new Date(4000) })
    await expect(deleteProfileAction(formData({ profileId: 'c1' }))).rejects.toThrow('REDIRECT:')
    expect(flash()).toMatchObject({ kind: 'deleted', profileId: 'c1', modifiedAt: 4000 })
  })

  it('requires a profileId before deleting', async () => {
    await expect(deleteProfileAction(formData({ profileId: ' ' }))).rejects.toThrow(
      /profileId is required/,
    )
    expect(deleteProfileMock).not.toHaveBeenCalled()
  })
})

describe('resetDynamicHistoryAction', () => {
  it('resets the dynamic history for a profile/endpoint pair', async () => {
    await resetDynamicHistoryAction('hello_world', formData({ profileId: 'c1' }))
    expect(resetDynamicHistoryMock).toHaveBeenCalledWith(
      expect.anything(),
      'profile',
      'c1',
      'hello_world',
    )
    expect(revalidatePathMock).toHaveBeenCalledWith('/profiles/c1')
  })

  it('slides the profile expiry', async () => {
    await resetDynamicHistoryAction('hello_world', formData({ profileId: 'c1' }))
    expect(slideProfileExpiryByIdMock).toHaveBeenCalledWith(expect.anything(), 'c1')
  })

  it('requires a profileId before resetting', async () => {
    await expect(
      resetDynamicHistoryAction('hello_world', formData({ profileId: ' ' })),
    ).rejects.toThrow(/profileId and endpoint are required/)
    expect(resetDynamicHistoryMock).not.toHaveBeenCalled()
  })
})

describe('resetScenarioProgressAction', () => {
  it('resets the endpoint progress and slides the profile expiry', async () => {
    await resetScenarioProgressAction('hello_world', formData({ profileId: 'c1' }))
    expect(resetScenarioProgressMock).toHaveBeenCalledWith(expect.anything(), 'c1', 'hello_world')
    expect(slideProfileExpiryByIdMock).toHaveBeenCalledWith(expect.anything(), 'c1')
  })
})
