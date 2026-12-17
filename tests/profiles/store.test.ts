import { type CommandStartedEvent, Db, MongoClient, MongoServerError } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { appendDynamicHistory, getDynamicHistory } from '../../src/lib/dynamic/history-store'
import {
  advanceScenarioProgress,
  captureProfileKeyMapping,
  clearGlobalMockScenario,
  countProfiles,
  deleteProfile,
  ensureIndexes,
  ensureProfileSearchIndex,
  getGlobalMockScenario,
  getProfile,
  getProfileForRequest,
  getProfileKeyMapping,
  getScenarioProgress,
  listGlobalMockScenarios,
  listProfileIds,
  listProfiles,
  listProfilesPage,
  ProfileKeyMappingConflictError,
  resetScenarioProgress,
  upsertGlobalMockScenario,
  upsertProfile,
} from '../../src/lib/profiles/store'

let mongod: MongoMemoryServer
let client: MongoClient
let db: Db

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  client = new MongoClient(mongod.getUri(), { monitorCommands: true })
  await client.connect()
  db = client.db('test')
  await ensureIndexes(db)
})

afterAll(async () => {
  await client.close()
  await mongod.stop()
})

beforeEach(async () => {
  await db.collection('mockProfiles').deleteMany({})
  await db.collection('profileKeyMappings').deleteMany({})
  await db.collection('globalMockScenarios').deleteMany({})
  await db.collection('scenarioProgress').deleteMany({})
  await db.collection('dynamicHistory').deleteMany({})
})

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('profile store', () => {
  it('creates a profile with timestamps on first upsert', async () => {
    await upsertProfile(db, {
      profileId: 'customer-123',
      displayName: 'Happy path',
      endpointScenarios: { hello_world: 'success' },
    })
    const p = await getProfile(db, 'customer-123')
    expect(p).not.toBeNull()
    expect(p!.displayName).toBe('Happy path')
    expect(p!.endpointScenarios).toEqual({ hello_world: 'success' })
    expect(p!.createdAt).toBeInstanceOf(Date)
    expect(p!.modifiedAt).toBeInstanceOf(Date)
  })

  it('updates scenarios and modifiedAt on re-upsert, preserving createdAt', async () => {
    await upsertProfile(db, { profileId: 'c1', endpointScenarios: { hello_world: 'success' } })
    const before = (await getProfile(db, 'c1'))!
    await sleep(10)
    await upsertProfile(db, { profileId: 'c1', endpointScenarios: { hello_world: 'failure' } })
    const after = (await getProfile(db, 'c1'))!
    expect(after.endpointScenarios).toEqual({ hello_world: 'failure' })
    expect(after.createdAt.getTime()).toBe(before.createdAt.getTime())
    expect(after.modifiedAt.getTime()).toBeGreaterThan(before.modifiedAt.getTime())
  })

  it('returns null for a missing profile', async () => {
    expect(await getProfile(db, 'ghost')).toBeNull()
  })

  it('lists profiles sorted by modifiedAt descending, without _id', async () => {
    await upsertProfile(db, { profileId: 'old', endpointScenarios: {} })
    await sleep(10)
    await upsertProfile(db, { profileId: 'new', endpointScenarios: {} })
    const profiles = await listProfiles(db)
    expect(profiles.map((p) => p.profileId)).toEqual(['new', 'old'])
    expect('_id' in profiles[0]).toBe(false)
  })

  it('lists live profile IDs, optionally narrowed to a given set', async () => {
    const now = new Date('2026-01-01T00:00:00Z')
    await upsertProfile(db, { profileId: 'a', endpointScenarios: {} }, { now })
    await upsertProfile(db, { profileId: 'b', endpointScenarios: {} }, { now })
    await upsertProfile(
      db,
      { profileId: 'gone', endpointScenarios: {}, ttl: '1m' },
      { now: new Date(now.getTime() - 120_000) },
    )
    expect((await listProfileIds(db, { now })).sort()).toEqual(['a', 'b'])
    expect(await listProfileIds(db, { among: ['b', 'gone', 'nope'], now })).toEqual(['b'])
  })

  it('pages live profiles newest first, breaking modifiedAt ties by profile ID', async () => {
    const batch = new Date('2026-01-02T00:00:00Z')
    const older = new Date('2026-01-01T00:00:00Z')
    for (const id of ['c', 'a', 'b']) {
      await upsertProfile(db, { profileId: id, endpointScenarios: {} }, { now: batch })
    }
    await upsertProfile(db, { profileId: 'old', endpointScenarios: {} }, { now: older })
    await upsertProfile(
      db,
      { profileId: 'expired', endpointScenarios: {}, ttl: '1m' },
      { now: new Date(batch.getTime() - 120_000) },
    )

    const first = await listProfilesPage(db, { limit: 2, now: batch })
    expect(first.profiles.map((p) => p.profileId)).toEqual(['a', 'b'])
    expect(first.next).toEqual({ modifiedAt: batch, profileId: 'b' })

    const second = await listProfilesPage(db, { after: first.next!, limit: 2, now: batch })
    expect(second.profiles.map((p) => p.profileId)).toEqual(['c', 'old'])
    expect('_id' in second.profiles[0]).toBe(false)
    expect(second.next).toBeNull()
  })

  it('reports no next page when the last page is exactly full', async () => {
    await upsertProfile(db, { profileId: 'a', endpointScenarios: {} })
    await upsertProfile(db, { profileId: 'b', endpointScenarios: {} })
    expect((await listProfilesPage(db, { limit: 2 })).next).toBeNull()
  })

  describe('searching the list', () => {
    beforeEach(async () => {
      await upsertProfile(db, { profileId: 'customer-101', displayName: 'Gold tier', endpointScenarios: {} })
      await upsertProfile(db, { profileId: 'customer-102', displayName: 'Silver tier', endpointScenarios: {} })
      await upsertProfile(db, { profileId: 'Partner-7', displayName: 'The Who', endpointScenarios: {} })
    })

    const ids = async (query: string) =>
      (await listProfilesPage(db, { limit: 50, query })).profiles.map((p) => p.profileId).sort()

    it('matches the start of a profile ID, case-sensitively', async () => {
      expect(await ids('customer-10')).toEqual(['customer-101', 'customer-102'])
      expect(await ids('Partner')).toEqual(['Partner-7'])
      expect(await ids('ustomer')).toEqual([])
    })

    it('matches whole words of the display name or ID, ignoring case', async () => {
      expect(await ids('gold')).toEqual(['customer-101'])
      expect(await ids('TIER')).toEqual(['customer-101', 'customer-102'])
      expect(await ids('partner')).toEqual(['Partner-7'])
      expect(await ids('102')).toEqual(['customer-102'])
      expect(await ids('the')).toEqual(['Partner-7'])
      expect(await ids('gol')).toEqual([])
    })

    it('requires every word, and treats $text syntax and regex characters literally', async () => {
      expect(await ids('silver tier')).toEqual(['customer-102'])
      expect(await ids('gold silver')).toEqual([])
      expect(await ids('-gold')).toEqual(['customer-101'])
      expect(await ids('"tier')).toEqual(['customer-101', 'customer-102'])
      expect(await ids('customer.10')).toEqual([])
      expect(await ids('   ')).toEqual(['Partner-7', 'customer-101', 'customer-102'])
    })

    it('pages a search with the same cursor as the full list', async () => {
      const first = await listProfilesPage(db, { limit: 1, query: 'tier' })
      const second = await listProfilesPage(db, { after: first.next!, limit: 1, query: 'tier' })
      expect([...first.profiles, ...second.profiles].map((p) => p.profileId).sort()).toEqual([
        'customer-101',
        'customer-102',
      ])
      expect(second.next).toBeNull()
    })

    it('counts live profiles, or those a search matches', async () => {
      const now = new Date()
      await upsertProfile(
        db,
        { profileId: 'customer-gone', endpointScenarios: {}, ttl: '1m' },
        { now: new Date(now.getTime() - 120_000) },
      )
      expect(await countProfiles(db, { now })).toBe(3)
      expect(await countProfiles(db, { query: 'customer', now })).toBe(2)
    })
  })

  it('lists when a mocked request last used each profile, to the minute', async () => {
    const saved = new Date('2026-03-01T09:00:00Z')
    for (const profileId of ['used', 'edited-only', 'idle']) {
      await upsertProfile(db, { profileId, endpointScenarios: {} }, { now: saved })
    }
    const at = (time: string) => new Date(`2026-03-01T${time}Z`)
    await getProfileForRequest(db, 'used', at('10:00:00'))
    await getProfileForRequest(db, 'used', at('10:00:59'))
    const lastUsed = async () =>
      Object.fromEntries(
        (await listProfilesPage(db, { limit: 50, now: saved })).profiles.map((p) => [p.profileId, p.lastUsedAt]),
      )
    expect(await lastUsed()).toEqual({ used: at('10:00:00'), 'edited-only': undefined, idle: undefined })

    await getProfileForRequest(db, 'used', at('10:01:30'))
    await upsertProfile(db, { profileId: 'edited-only', displayName: 'Edited', endpointScenarios: {} }, { now: saved })
    expect(await lastUsed()).toEqual({ used: at('10:01:30'), 'edited-only': undefined, idle: undefined })
  })

  it('keeps last used out of saves, their changes, the sort order and other reads', async () => {
    const saved = new Date('2026-03-01T09:00:00Z')
    await upsertProfile(db, { profileId: 'used', endpointScenarios: { a: 'default' } }, { now: saved })
    await getProfileForRequest(db, 'used', new Date('2026-03-01T10:00:00Z'))

    expect((await getProfile(db, 'used', saved))!.modifiedAt).toEqual(saved)
    expect('lastUsedAt' in (await getProfile(db, 'used', saved))!).toBe(false)
    expect('lastUsedAt' in (await listProfiles(db, 20, saved))[0]).toBe(false)
    expect('lastUsedAt' in (await getProfileForRequest(db, 'used', saved))!).toBe(false)

    const resave = await upsertProfile(db, { profileId: 'used', endpointScenarios: { a: 'default' } }, { now: saved })
    expect(resave.changes).toEqual([])
    const [listed] = (await listProfilesPage(db, { limit: 50, now: saved })).profiles
    expect(listed.lastUsedAt).toEqual(new Date('2026-03-01T10:00:00Z'))
  })

  it('reports what an upsert changed', async () => {
    const first = await upsertProfile(db, { profileId: 'ch', displayName: 'Gold', endpointScenarios: { a: 'default' } })
    expect(first.changes).toEqual([
      { field: 'displayName', to: 'Gold' },
      { field: 'scenario', endpoint: 'a', to: 'default' },
    ])
    const second = await upsertProfile(db, { profileId: 'ch', endpointScenarios: { a: 'failure' } })
    // An omitted display name keeps the stored one, so it is not a change.
    expect(second.changes).toEqual([{ field: 'scenario', endpoint: 'a', from: 'default', to: 'failure' }])
    expect((await upsertProfile(db, { profileId: 'ch', endpointScenarios: { a: 'failure' } })).changes).toEqual([])
  })

  it('reports whether an upsert created the profile', async () => {
    expect(await upsertProfile(db, { profileId: 'c1', endpointScenarios: {} })).toMatchObject({ created: true })
    expect(await upsertProfile(db, { profileId: 'c1', endpointScenarios: {} })).toMatchObject({ created: false })
  })

  it('pages the profile list from an index rather than an in-memory sort', async () => {
    for (let i = 0; i < 5; i++) {
      await upsertProfile(db, { profileId: `c${i}`, endpointScenarios: {} })
    }
    const plan = await db
      .collection('mockProfiles')
      .find({ $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }] })
      .sort({ modifiedAt: -1, profileId: 1 })
      .limit(3)
      .explain()
    const stages = JSON.stringify(plan.queryPlanner.winningPlan)
    expect(stages).toContain('modifiedAt_-1_profileId_1')
    expect(stages).not.toContain('"stage":"SORT"')
  })

  it('has no TTL index on the collection', async () => {
    const indexes = await db.collection('mockProfiles').indexes()
    expect(indexes.every((i) => i.expireAfterSeconds === undefined)).toBe(true)
  })

  it('deletes a profile and its key mappings while leaving unrelated records', async () => {
    await upsertProfile(db, { profileId: 'c1', endpointScenarios: { hello_world: 'success' } })
    await upsertProfile(db, { profileId: 'c2', endpointScenarios: { hello_world: 'failure' } })
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'c1',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-2',
      profileId: 'c2',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })

    await deleteProfile(db, 'c1')

    await expect(getProfile(db, 'c1')).resolves.toBeNull()
    await expect(getProfile(db, 'c2')).resolves.toMatchObject({ profileId: 'c2' })
    await expect(getProfileKeyMapping(db, 'order-id', 'evt-1')).resolves.toBeNull()
    await expect(getProfileKeyMapping(db, 'order-id', 'evt-2')).resolves.toMatchObject({
      profileId: 'c2',
    })
  })
})

describe('profile key mapping store', () => {
  it('creates and resolves a profile key mapping', async () => {
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })

    const mapping = await getProfileKeyMapping(db, 'order-id', 'evt-1')
    expect(mapping).toMatchObject({
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })
    expect(mapping!.createdAt).toBeInstanceOf(Date)
    expect(mapping!.modifiedAt).toBeInstanceOf(Date)
    expect('_id' in mapping!).toBe(false)
  })

  it('idempotently recaptures the same key for the same profile id', async () => {
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })
    const before = (await getProfileKeyMapping(db, 'order-id', 'evt-1'))!
    await sleep(10)

    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'customer_status' },
    })

    const after = (await getProfileKeyMapping(db, 'order-id', 'evt-1'))!
    expect(after.profileId).toBe('account-123')
    expect(after.createdAt.getTime()).toBe(before.createdAt.getTime())
    expect(after.modifiedAt.getTime()).toBeGreaterThan(before.modifiedAt.getTime())
    expect(after.capturedBy).toEqual({ system: 'hello-system', endpoint: 'customer_status' })
  })

  it('does not rewrite a mapping when a recapture changes nothing', async () => {
    const input = {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    }
    await captureProfileKeyMapping(db, input)
    const before = (await getProfileKeyMapping(db, 'order-id', 'evt-1'))!
    await sleep(10)

    await captureProfileKeyMapping(db, input)

    expect(await getProfileKeyMapping(db, 'order-id', 'evt-1')).toEqual(before)
  })

  it('rejects the same namespace and key captured for a different profile id', async () => {
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })

    await expect(
      captureProfileKeyMapping(db, {
        namespace: 'order-id',
        key: 'evt-1',
        profileId: 'account-999',
        capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
      }),
    ).rejects.toMatchObject({
      namespace: 'order-id',
      key: 'evt-1',
      existingProfileId: 'account-123',
      newProfileId: 'account-999',
    })
    await expect(
      captureProfileKeyMapping(db, {
        namespace: 'order-id',
        key: 'evt-1',
        profileId: 'account-999',
        capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
      }),
    ).rejects.toBeInstanceOf(ProfileKeyMappingConflictError)
  })

  it('allows different keys to map to the same profile id', async () => {
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-1',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
    })
    await captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key: 'evt-2',
      profileId: 'account-123',
      capturedBy: { system: 'hello-system', endpoint: 'customer_status' },
    })

    await expect(getProfileKeyMapping(db, 'order-id', 'evt-1')).resolves.toMatchObject({
      profileId: 'account-123',
    })
    await expect(getProfileKeyMapping(db, 'order-id', 'evt-2')).resolves.toMatchObject({
      profileId: 'account-123',
    })
  })

  it('returns null for a missing profile key mapping', async () => {
    expect(await getProfileKeyMapping(db, 'order-id', 'missing')).toBeNull()
  })

  it('creates mapping indexes, expiring only on the document-carried expiresAt', async () => {
    const indexes = await db.collection('profileKeyMappings').indexes()
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { namespace: 1, key: 1 }, unique: true }),
        expect.objectContaining({ key: { profileId: 1 } }),
        // expireAfterSeconds is a constant 0: the window lives in the document,
        // so changing PROFILE_KEY_TTL_DURATION needs no index migration.
        expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
      ]),
    )
    const ttlIndexes = indexes.filter((i) => i.expireAfterSeconds !== undefined)
    expect(ttlIndexes.map((i) => i.key)).toEqual([{ expiresAt: 1 }])
  })
})

describe('profile key mapping expiry', () => {
  const capture = (
    profileId: string,
    ephemeralTtlSeconds: number | null,
    key = 'evt-1',
  ): Promise<void> =>
    captureProfileKeyMapping(db, {
      namespace: 'order-id',
      key,
      profileId,
      capturedBy: { system: 'hello-system', endpoint: 'hello_world' },
      ephemeralTtlSeconds,
    })

  const expiresAtOf = async (key = 'evt-1'): Promise<Date | undefined> =>
    (await getProfileKeyMapping(db, 'order-id', key))?.expiresAt

  it('stamps an expiry on a capture for a profile that does not exist', async () => {
    const before = Date.now()
    await capture('ghost-1', 3600)

    const expiresAt = await expiresAtOf()
    expect(expiresAt).toBeInstanceOf(Date)
    expect(expiresAt!.getTime()).toBeGreaterThanOrEqual(before + 3600 * 1000)
    expect(expiresAt!.getTime()).toBeLessThanOrEqual(Date.now() + 3600 * 1000)
  })

  it('leaves a capture for a real profile with no expiry at all', async () => {
    await capture('account-123', null)
    expect(await expiresAtOf()).toBeUndefined()
  })

  it('slides the expiry forward each time the same owner-less key is recaptured', async () => {
    await capture('ghost-1', 60)
    const first = await expiresAtOf()

    await capture('ghost-1', 3600)
    const second = await expiresAtOf()

    expect(second!.getTime()).toBeGreaterThan(first!.getTime())
  })

  it('clears the expiry when a later capture finds the profile now exists', async () => {
    await capture('ghost-1', 60)
    expect(await expiresAtOf()).toBeInstanceOf(Date)

    await capture('ghost-1', null)
    expect(await expiresAtOf()).toBeUndefined()
  })

  it('clears the expiry on every mapping when the profile is created', async () => {
    await capture('ghost-1', 60, 'evt-1')
    await capture('ghost-1', 60, 'evt-2')
    await capture('other-ghost', 60, 'evt-3')

    await upsertProfile(db, { profileId: 'ghost-1', endpointScenarios: {} })

    // Promotion must not depend on another capture ever arriving, or a mapping
    // captured before the profile existed would expire out from under it.
    expect(await expiresAtOf('evt-1')).toBeUndefined()
    expect(await expiresAtOf('evt-2')).toBeUndefined()
    expect(await expiresAtOf('evt-3')).toBeInstanceOf(Date)
  })

  it('lets a real profile claim a key whose orphan mapping has expired', async () => {
    await capture('ghost-1', 60)
    // Backdate past the expiry: Mongo's TTL monitor sweeps about once a minute,
    // so an expired row is routinely still present when the next capture lands.
    await db
      .collection('profileKeyMappings')
      .updateOne({ namespace: 'order-id', key: 'evt-1' }, { $set: { expiresAt: new Date(1) } })

    await expect(capture('account-123', null)).resolves.toBeUndefined()

    const mapping = await getProfileKeyMapping(db, 'order-id', 'evt-1')
    expect(mapping).toMatchObject({ profileId: 'account-123' })
    expect(mapping?.expiresAt).toBeUndefined()
  })

  it('still rejects a conflict when the existing mapping has not expired', async () => {
    await capture('ghost-1', 3600)

    await expect(capture('account-123', null)).rejects.toBeInstanceOf(
      ProfileKeyMappingConflictError,
    )
  })
})

describe('scenario progress store', () => {
  const STEPS = ['timeout', 'review_hold', 'default']

  it('counts calls served per profile and endpoint, starting at 1', async () => {
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(1)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(2)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(3)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(4)
  })

  it('tracks progress independently per profile and per endpoint', async () => {
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    expect(await advanceScenarioProgress(db, 'c2', 'assess', STEPS)).toBe(1)
    expect(await advanceScenarioProgress(db, 'c1', 'notify', STEPS)).toBe(1)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(3)
  })

  it('resets to 1 when the steps change', async () => {
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', ['default', 'timeout'])).toBe(1)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', ['default', 'timeout'])).toBe(2)
  })

  it('advances atomically under concurrent calls', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => advanceScenarioProgress(db, 'c1', 'assess', STEPS)),
    )
    expect([...results].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('uses object updates when concurrent calls start a reordered sequence', async () => {
    const updates: unknown[] = []
    function recordUpdate({ commandName, command }: CommandStartedEvent) {
      if (commandName === 'findAndModify' && command.findAndModify === 'scenarioProgress') {
        updates.push(command.update)
      }
      if (commandName === 'update' && command.update === 'scenarioProgress') {
        for (const write of command.updates as { u: unknown }[]) updates.push(write.u)
      }
    }

    client.on('commandStarted', recordUpdate)
    try {
      await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
      await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
      const [before] = await getScenarioProgress(db, 'c1')
      const reordered = ['review_hold', 'timeout', 'default']
      const results = await Promise.all(
        Array.from({ length: 5 }, () => advanceScenarioProgress(db, 'c1', 'assess', reordered)),
      )
      expect(results.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
      expect(await getScenarioProgress(db, 'c1')).toEqual([
        expect.objectContaining({ steps: reordered, served: 5, createdAt: before.createdAt }),
      ])
    } finally {
      client.off('commandStarted', recordUpdate)
    }

    expect(updates.length).toBeGreaterThan(0)
    expect(
      updates.every((update) => update !== null && typeof update === 'object' && !Array.isArray(update)),
    ).toBe(true)
  })

  it('lists progress for a profile without _id', async () => {
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'notify', ['default'])
    await advanceScenarioProgress(db, 'c2', 'assess', STEPS)

    const progress = await getScenarioProgress(db, 'c1')
    expect(progress).toHaveLength(2)
    expect(progress.find((p) => p.endpointName === 'assess')).toMatchObject({
      profileId: 'c1',
      served: 2,
      steps: STEPS,
    })
    expect(progress.find((p) => p.endpointName === 'notify')).toMatchObject({ served: 1 })
    expect(progress.every((p) => !('_id' in p))).toBe(true)
  })

  it('resets progress for a single endpoint', async () => {
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'notify', STEPS)

    await resetScenarioProgress(db, 'c1', 'assess')

    expect(await getScenarioProgress(db, 'c1')).toHaveLength(1)
    expect(await advanceScenarioProgress(db, 'c1', 'assess', STEPS)).toBe(1)
  })

  it('resets all progress for a profile when no endpoint is given', async () => {
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c1', 'notify', STEPS)
    await advanceScenarioProgress(db, 'c2', 'assess', STEPS)

    await resetScenarioProgress(db, 'c1')

    expect(await getScenarioProgress(db, 'c1')).toHaveLength(0)
    expect(await getScenarioProgress(db, 'c2')).toHaveLength(1)
  })

  it('deleteProfile also removes its scenario progress', async () => {
    await upsertProfile(db, { profileId: 'c1', endpointScenarios: { assess: STEPS } })
    await advanceScenarioProgress(db, 'c1', 'assess', STEPS)
    await advanceScenarioProgress(db, 'c2', 'assess', STEPS)

    await deleteProfile(db, 'c1')

    expect(await getScenarioProgress(db, 'c1')).toHaveLength(0)
    expect(await getScenarioProgress(db, 'c2')).toHaveLength(1)
  })

  it('stores sequence values on the profile itself', async () => {
    await upsertProfile(db, {
      profileId: 'c1',
      endpointScenarios: { assess: STEPS, notify: 'default' },
    })
    const p = (await getProfile(db, 'c1'))!
    expect(p.endpointScenarios).toEqual({ assess: STEPS, notify: 'default' })
  })
})

describe('global mock scenario store', () => {
  it('creates and resolves a global scenario selection', async () => {
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'real',
    })

    const selection = await getGlobalMockScenario(db, 'hello-system', 'oauth_token')
    expect(selection).toMatchObject({
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'real',
    })
    expect(selection!.createdAt).toBeInstanceOf(Date)
    expect(selection!.modifiedAt).toBeInstanceOf(Date)
    expect('_id' in selection!).toBe(false)
  })

  it('updates an existing global scenario selection', async () => {
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'real',
    })
    const before = (await getGlobalMockScenario(db, 'hello-system', 'oauth_token'))!
    await sleep(10)

    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'default',
    })

    const after = (await getGlobalMockScenario(db, 'hello-system', 'oauth_token'))!
    expect(after.scenario).toBe('default')
    expect(after.createdAt.getTime()).toBe(before.createdAt.getTime())
    expect(after.modifiedAt.getTime()).toBeGreaterThan(before.modifiedAt.getTime())
  })

  it('clears a global scenario selection', async () => {
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'real',
    })
    await clearGlobalMockScenario(db, 'hello-system', 'oauth_token')
    await expect(getGlobalMockScenario(db, 'hello-system', 'oauth_token')).resolves.toBeNull()
  })

  it('clearing a global selection also drops its global dynamic history', async () => {
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'oauth_token',
      scenario: 'dynamic',
    })
    await appendDynamicHistory(db, 'global', 'hello-system', 'oauth_token', 'dynamic', 'expired', 10)

    await clearGlobalMockScenario(db, 'hello-system', 'oauth_token')

    expect(await getDynamicHistory(db, 'global', 'hello-system', 'oauth_token', 'dynamic')).toEqual([])
  })

  it('clearing one global selection leaves another endpoint\'s dynamic history intact', async () => {
    await appendDynamicHistory(db, 'global', 'hello-system', 'oauth_token', 'dynamic', 'expired', 10)
    await appendDynamicHistory(db, 'global', 'hello-system', 'other_endpoint', 'dynamic', 'ok', 10)

    await clearGlobalMockScenario(db, 'hello-system', 'oauth_token')

    expect(await getDynamicHistory(db, 'global', 'hello-system', 'other_endpoint', 'dynamic')).toEqual(['ok'])
  })

  it('lists global scenario selections sorted by modifiedAt descending', async () => {
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'old_endpoint',
      scenario: 'real',
    })
    await sleep(10)
    await upsertGlobalMockScenario(db, {
      system: 'hello-system',
      endpoint: 'new_endpoint',
      scenario: 'default',
    })

    const selections = await listGlobalMockScenarios(db)
    expect(selections.map((s) => s.endpoint)).toEqual(['new_endpoint', 'old_endpoint'])
  })
})

describe('dynamicHistory index reconciliation on upgrade', () => {
  // Simulates a pre-feature deployment: the collection already carries the old
  // 3-field unique index without `scenario`. ensureIndexes must drop it so the
  // per-scenario windows this feature adds are no longer rejected by the stale
  // (stricter) constraint. Uses its own db so the shared fixture — which never
  // had the old index — is untouched.
  let upgradeDb: Db

  beforeEach(() => {
    upgradeDb = client.db(`upgrade-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  })

  it('drops the stale 3-field unique index and lets a second scenario be appended', async () => {
    const staleName = await upgradeDb
      .collection('dynamicHistory')
      .createIndex({ ownerType: 1, ownerKey: 1, endpointName: 1 }, { unique: true })
    // Without reconciliation, this old index rejects two scenarios on one endpoint.
    await upgradeDb.collection('dynamicHistory').insertOne({
      ownerType: 'profile',
      ownerKey: 'p1',
      endpointSlug: 'ep',
      scenario: 'by-amount',
      history: ['hold'],
    })
    await expect(
      upgradeDb.collection('dynamicHistory').insertOne({
        ownerType: 'profile',
        ownerKey: 'p1',
        endpointSlug: 'ep',
        scenario: 'default',
        history: ['success'],
      }),
    ).rejects.toMatchObject({ code: 11000 })
    await upgradeDb.collection('dynamicHistory').deleteMany({})

    await ensureIndexes(upgradeDb)

    const names = (await upgradeDb.collection('dynamicHistory').indexes()).map((i) => i.name)
    expect(names).not.toContain(staleName)
    expect(names).toContain('dynamicHistory_owner_endpoint_scenario_unique')

    // Two scenarios on the same endpoint now coexist instead of colliding.
    await appendDynamicHistory(upgradeDb, 'profile', 'p1', 'ep', 'by-amount', 'hold', 10)
    await appendDynamicHistory(upgradeDb, 'profile', 'p1', 'ep', 'default', 'success', 10)
    expect(await getDynamicHistory(upgradeDb, 'profile', 'p1', 'ep', 'by-amount')).toEqual(['hold'])
    expect(await getDynamicHistory(upgradeDb, 'profile', 'p1', 'ep', 'default')).toEqual(['success'])
  })

  it('is idempotent: a second ensureIndexes call keeps the named 4-field index', async () => {
    await ensureIndexes(upgradeDb)
    await ensureIndexes(upgradeDb)
    const names = (await upgradeDb.collection('dynamicHistory').indexes()).map((i) => i.name)
    expect(names.filter((n) => n === 'dynamicHistory_owner_endpoint_scenario_unique')).toHaveLength(1)
  })
})

describe('profile search index on DocumentDB', () => {
  const keys = { profileId: 'text', displayName: 'text' }
  const fakeDb = (createIndex: ReturnType<typeof vi.fn>) =>
    ({ collection: () => ({ createIndex }) }) as unknown as Db

  it('builds the index without stemming or stop words where the server allows it', async () => {
    const createIndex = vi.fn().mockResolvedValue('mockProfiles_search_text')
    await ensureProfileSearchIndex(fakeDb(createIndex))
    expect(createIndex.mock.calls).toEqual([
      [keys, { name: 'mockProfiles_search_text', default_language: 'none' }],
    ])
  })

  it('falls back to the default language when DocumentDB rejects default_language', async () => {
    const createIndex = vi
      .fn()
      .mockRejectedValueOnce(
        new MongoServerError({ message: 'Field \'default_language\' is currently not supported', code: 303 }),
      )
      .mockResolvedValueOnce('mockProfiles_search_text')
    await ensureProfileSearchIndex(fakeDb(createIndex))
    expect(createIndex.mock.calls[1]).toEqual([keys, { name: 'mockProfiles_search_text' }])
  })

  it('fails on any other error instead of building an English index', async () => {
    const conflict = new MongoServerError({ message: 'Index with name already exists', code: 85 })
    const createIndex = vi.fn().mockRejectedValue(conflict)
    await expect(ensureProfileSearchIndex(fakeDb(createIndex))).rejects.toBe(conflict)
    expect(createIndex).toHaveBeenCalledTimes(1)
  })
})

describe('mocked-request profile lookup on DocumentDB', () => {
  const now = new Date('2026-03-01T10:00:00Z')
  const HOUR = 3_600_000

  // DocumentDB has no pipeline-form updates, so the fake offers only findOne and an
  // updateOne that refuses one.
  function fakeDb(stored: Record<string, unknown> | null) {
    const findOne = vi.fn().mockResolvedValue(stored)
    const updateOne = vi.fn(async (_filter: unknown, update: unknown) => {
      if (Array.isArray(update)) {
        throw new MongoServerError({ message: 'Unsupported update operation', code: 303 })
      }
      return { matchedCount: 1, modifiedCount: 1 }
    })
    const db = { collection: () => ({ findOne, updateOne }) } as unknown as Db
    return { db, findOne, updateOne }
  }

  it('returns null for a missing profile and writes nothing', async () => {
    const { db, findOne, updateOne } = fakeDb(null)
    expect(await getProfileForRequest(db, 'nobody', now)).toBeNull()
    expect(findOne.mock.calls[0][0]).toEqual({
      profileId: 'nobody',
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
    })
    expect(updateOne).not.toHaveBeenCalled()
  })

  it('serves a permanent profile and advances lastUsedAt at most once a minute', async () => {
    const permanent = { profileId: 'p', endpointScenarios: {}, createdAt: now, modifiedAt: now }
    const stale = fakeDb({ ...permanent, lastUsedAt: new Date(now.getTime() - 61_000) })
    expect(await getProfileForRequest(stale.db, 'p', now)).toEqual(permanent)
    expect(stale.updateOne.mock.calls).toEqual([
      [
        { profileId: 'p', $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] },
        { $max: { lastUsedAt: now } },
      ],
    ])

    const recent = fakeDb({ ...permanent, lastUsedAt: new Date(now.getTime() - 59_000) })
    expect(await getProfileForRequest(recent.db, 'p', now)).toEqual(permanent)
    expect(recent.updateOne).not.toHaveBeenCalled()
  })

  it('slides a sliding-expiry profile with $max, guarded against a concurrent expiry or ttl change', async () => {
    const sliding = {
      profileId: 's',
      endpointScenarios: {},
      createdAt: now,
      modifiedAt: now,
      ttl: '1h',
      expiresAt: new Date(now.getTime() + 10 * 60_000),
    }
    const { db, updateOne } = fakeDb({ ...sliding, lastUsedAt: new Date(now.getTime() - 10_000) })
    expect(await getProfileForRequest(db, 's', now)).toEqual(sliding)
    expect(updateOne.mock.calls).toEqual([
      [
        { profileId: 's', ttl: '1h', expiresAt: { $gt: now } },
        { $max: { expiresAt: new Date(now.getTime() + HOUR) } },
      ],
    ])
  })
})
