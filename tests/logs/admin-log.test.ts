import { Db, MongoClient } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { writeAdminLog } from '../../src/lib/logs/admin-log'
import { listLogSummaries } from '../../src/lib/logs/store'
import { ensureIndexes } from '../../src/lib/profiles/store'

let mongod: MongoMemoryServer
let client: MongoClient
let db: Db

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  client = new MongoClient(mongod.getUri())
  await client.connect()
  db = client.db('test')
  await ensureIndexes(db)
})

afterAll(async () => {
  await client.close()
  await mongod.stop()
})

beforeEach(async () => {
  await db.collection('requestLogs').deleteMany({})
})

describe('writeAdminLog', () => {
  it('writes an admin log entry with the action and endpoint', async () => {
    await writeAdminLog(db, 'p1', 'progress_reset', { endpoint: 'hello_world' })
    const entries = await listLogSummaries(db, {})
    expect(entries).toHaveLength(1)
    expect(entries[0].kind).toBe('admin')
    expect(entries[0].profileId).toBe('p1')
    expect(entries[0].trace.adminAction).toBe('progress_reset')
    expect(entries[0].trace.adminEndpoint).toBe('hello_world')
  })

  it('records what a profile save changed', async () => {
    const changes = [{ field: 'scenario' as const, endpoint: 'hello_world', from: 'default', to: 'failure' }]
    await writeAdminLog(db, 'p1', 'profile_saved', { changes })
    const [entry] = await listLogSummaries(db, {})
    expect(entry.trace.profileChanges).toEqual(changes)
    expect(entry.trace.adminEndpoint).toBeUndefined()
  })

  it('marks a save that created the profile', async () => {
    await writeAdminLog(db, 'p1', 'profile_saved', { changes: [{ field: 'displayName', to: 'Gold' }], created: true })
    await writeAdminLog(db, 'p1', 'profile_saved', { changes: [{ field: 'displayName', from: 'Gold', to: 'Silver' }] })
    // Both land in the same millisecond, so pick them out by content rather than list order.
    const entries = await listLogSummaries(db, {})
    const created = entries.find((e) => e.trace.profileChanges?.[0]?.to === 'Gold')
    const edited = entries.find((e) => e.trace.profileChanges?.[0]?.to === 'Silver')
    expect(created?.trace.profileCreated).toBe(true)
    expect(edited && 'profileCreated' in edited.trace).toBe(false)
  })

  it('writes nothing for a profile save that changed nothing', async () => {
    await writeAdminLog(db, 'p1', 'profile_saved', { changes: [] })
    expect(await listLogSummaries(db, {})).toEqual([])
  })

  it('still logs creating a profile that sets nothing beyond the defaults', async () => {
    await writeAdminLog(db, 'p1', 'profile_saved', { changes: [], created: true })
    const [entry] = await listLogSummaries(db, {})
    expect(entry.trace).toEqual({ adminAction: 'profile_saved', profileChanges: [], profileCreated: true })
  })

  it('omits adminEndpoint when not provided', async () => {
    await writeAdminLog(db, 'p2', 'profile_saved')
    const entries = await listLogSummaries(db, {})
    expect(entries[0].trace.adminEndpoint).toBeUndefined()
  })

  it('never throws when the db write fails', async () => {
    await expect(
      writeAdminLog({} as unknown as Db, 'p3', 'profile_saved'),
    ).resolves.toBeUndefined()
  })
})
