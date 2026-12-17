import { Db, MongoClient, MongoServerError } from 'mongodb'
import { parseRequestLogTtlSeconds, profileTtlSeconds, TTL_UNIT_SECONDS } from '../config'
import { pruneOrphanedHistoryOnce } from '../dynamic/prune'
import { resolveMongoUri } from '../mongo/embedded'
import { escapeRegex } from '../regex'
import { profileChanges, type ProfileChange } from './changes'
import { startProfileSweeper } from './sweeper'

/**
 * A profile's scenario selection for one endpoint: a single scenario key, or
 * an ordered sequence of scenario keys served call-by-call (sticking on the
 * last step once the sequence is exhausted).
 */
export type ScenarioSelection = string | string[]

export interface MockProfile {
  profileId: string
  displayName?: string
  endpointScenarios: Record<string, ScenarioSelection>
  createdAt: Date
  modifiedAt: Date
  /**
   * The duration this profile slides by ("2h"), stored so a changed
   * PROFILE_API_TTL_DURATION never moves an existing profile. Absent, together
   * with `expiresAt`, on a profile that never expires.
   */
  ttl?: string
  expiresAt?: Date
}

/** A `PUT`'s `ttl`: a duration to (re)start the expiry with, or `false` for none. */
export type ProfileTtlRequest = string | false

export interface ScenarioProgress {
  profileId: string
  endpointName: string
  steps: string[]
  served: number
  createdAt: Date
  modifiedAt: Date
}

export interface ProfileKeyMapping {
  namespace: string
  key: string
  profileId: string
  capturedBy: {
    system: string
    endpoint: string
  }
  createdAt: Date
  modifiedAt: Date
  /**
   * Set only on mappings captured for a profile ID with no profile document (an
   * unmocked caller under UNMOCKED_USERS=DEFAULT_MOCK/REAL). A TTL index reaps
   * the row at this instant; mappings owned by a real profile omit the field
   * entirely and never expire.
   */
  expiresAt?: Date
}

export interface ProfileKeyMappingCaptureInput {
  namespace: string
  key: string
  profileId: string
  capturedBy: {
    system: string
    endpoint: string
  }
  /**
   * Owner-lifecycle signal, mirroring `appendDynamicHistory`. A number means the
   * profile does not exist, so the row gets a sliding `expiresAt`. `null` means
   * the owner is real, and any `expiresAt` left from before the profile existed
   * is cleared so the mapping becomes permanent.
   */
  ephemeralTtlSeconds?: number | null
}

export interface GlobalMockScenario {
  system: string
  endpoint: string
  scenario: string
  createdAt: Date
  modifiedAt: Date
}

export interface GlobalMockScenarioInput {
  system: string
  endpoint: string
  scenario: string
}

export class ProfileKeyMappingConflictError extends Error {
  constructor(
    readonly namespace: string,
    readonly key: string,
    readonly existingProfileId: string,
    readonly newProfileId: string,
  ) {
    super(
      `profile key mapping conflict for ${namespace}/${key}: ` +
        `${existingProfileId} already exists, got ${newProfileId}`,
    )
  }
}

// Pinned to globalThis for the same reason as the embedded mongod's URI memo
// (see mongo/embedded.ts): a module-level `let` is one value per *bundle*, not
// per process, so the UI's server components and the route handlers would each
// open their own client. Memoized as a promise so concurrent first callers
// await one connect() instead of racing to build two clients.
const globalScope = globalThis as typeof globalThis & {
  __mockServerMongoDb?: Promise<Db> | null
}

export async function getDb(): Promise<Db> {
  if (!globalScope.__mockServerMongoDb) {
    globalScope.__mockServerMongoDb = connectClient().then(
      (client) => client.db(dbName()),
      (err) => {
        // A failed connect must not poison the singleton — clear it so the next
        // call retries rather than returning the dead rejection.
        globalScope.__mockServerMongoDb = null
        throw err
      },
    )
  }
  return globalScope.__mockServerMongoDb
}

async function connectClient(): Promise<MongoClient> {
  const uri = await resolveMongoUri()
  const connected = new MongoClient(uri)
  await connected.connect()
  await ensureIndexes(connected.db(dbName()))
  await pruneOrphanedHistoryOnce(connected.db(dbName()))
  startProfileSweeper(connected.db(dbName()), sweepExpiredProfiles)
  return connected
}

function dbName(): string {
  return process.env.MONGODB_DB ?? 'mockDB'
}

export async function ensureIndexes(
  db: Db,
  requestLogTtlSeconds = parseRequestLogTtlSeconds(process.env.REQUEST_LOG_TTL_DURATION),
): Promise<void> {
  await db.collection('mockProfiles').createIndex({ profileId: 1 }, { unique: true })
  // Not a TTL index: an expired profile is removed by the sweeper (sweeper.ts) so
  // its key mappings, progress and history go with it, which a TTL monitor can't do.
  await db
    .collection('mockProfiles')
    .createIndex(
      { expiresAt: 1 },
      { name: 'mockProfiles_expiresAt', partialFilterExpression: { expiresAt: { $exists: true } } },
    )
  await db.collection('mockProfiles').createIndex({ modifiedAt: -1, profileId: 1 })
  await ensureProfileSearchIndex(db)
  await db.collection('profileKeyMappings').createIndex({ namespace: 1, key: 1 }, { unique: true })
  await db.collection('profileKeyMappings').createIndex({ profileId: 1 })
  // Mappings captured for a profile ID that has no profile document carry an
  // `expiresAt` and are reaped at that instant; mappings owned by a real profile
  // omit the field and are never touched. As with dynamicHistory the window lives
  // in the document, not the index, so expireAfterSeconds is a constant 0 and a
  // changed PROFILE_KEY_TTL_DURATION needs no index migration.
  await db.collection('profileKeyMappings').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  await db.collection('globalMockScenarios').createIndex({ system: 1, endpoint: 1 }, { unique: true })
  await db
    .collection('scenarioProgress')
    .createIndex({ profileId: 1, endpointName: 1 }, { unique: true })
  await ensureDynamicHistoryIndex(db)
  // Request logs expire via a TTL index whose window is configurable with
  // REQUEST_LOG_TTL_DURATION (default 1d); see src/lib/logs/store.ts.
  await ensureRequestLogTtlIndex(db, requestLogTtlSeconds)
  await db.collection('requestLogs').createIndex({ logId: 1 }, { unique: true })
  await db.collection('requestLogs').createIndex({ profileId: 1, ts: -1 })
  await db.collection('requestLogs').createIndex({ endpoint: 1, ts: -1 })
  // Serves the unfiltered first-page/live list, which sorts by { ts: -1, logId: -1 }.
  // Without it that query COLLSCANs the whole collection into a blocking in-memory
  // sort (slow first load); with it the sort is index-ordered and stops at `limit`.
  // It also backs the keyset (ts, logId) `$or` bounds used by before/since paging.
  await db.collection('requestLogs').createIndex({ ts: -1, logId: -1 })
  // Compound with `ts` like every other filter index here, so a future trace-ID
  // filter stays index-ordered under the { ts: -1, logId: -1 } sort instead of
  // falling into a blocking in-memory sort. Sparse because untraced requests
  // write no `traceId` at all, so the index skips them rather than carrying a
  // null per row.
  await db.collection('requestLogs').createIndex({ traceId: 1, ts: -1 }, { sparse: true })
}

const UNSUPPORTED_ON_DOCUMENTDB = 303

// `none` turns off stemming and stop words. DocumentDB rejects it (code 303) and
// builds only English text indexes, so there search stems, drops stop words and
// matches any word of the query rather than all of them.
export async function ensureProfileSearchIndex(db: Db): Promise<void> {
  const profiles = db.collection('mockProfiles')
  const keys = { profileId: 'text', displayName: 'text' } as const
  const options = { name: 'mockProfiles_search_text' }
  try {
    await profiles.createIndex(keys, { ...options, default_language: 'none' })
  } catch (err) {
    if (!(err instanceof MongoServerError) || err.code !== UNSUPPORTED_ON_DOCUMENTDB) throw err
    await profiles.createIndex(keys, options)
  }
}

// Reconcile the requestLogs { ts: 1 } TTL index to `ttlSeconds`. MongoDB rejects
// a createIndex that only changes expireAfterSeconds on an existing index, so we
// introspect first and migrate in place with collMod when the retention window
// changed — no drop, no data loss. A stray non-TTL ts_1 index (never created by
// this app, but possible on a hand-modified DB) can't be converted with collMod,
// so it's dropped and recreated.
async function ensureRequestLogTtlIndex(db: Db, ttlSeconds: number): Promise<void> {
  const collection = db.collection('requestLogs')
  // indexes() throws NamespaceNotFound (26) before the collection exists — on a
  // fresh DB there's no index to reconcile, so treat that as "none".
  const indexes = await collection.indexes().catch((err: unknown) => {
    if (err instanceof MongoServerError && err.code === 26) return []
    throw err
  })
  const existing = indexes.find(
    (index) => JSON.stringify(index.key) === JSON.stringify({ ts: 1 }),
  )

  if (!existing) {
    await collection.createIndex({ ts: 1 }, { expireAfterSeconds: ttlSeconds })
    return
  }
  if (existing.expireAfterSeconds === ttlSeconds) return

  if (typeof existing.expireAfterSeconds === 'number') {
    await db.command({
      collMod: 'requestLogs',
      index: { keyPattern: { ts: 1 }, expireAfterSeconds: ttlSeconds },
    })
    return
  }

  // Non-TTL ts_1 index: convert by dropping and recreating with the TTL.
  await collection.dropIndex(existing.name as string)
  await collection.createIndex({ ts: 1 }, { expireAfterSeconds: ttlSeconds })
}

// Reconcile the dynamicHistory unique index. Per-scenario history windows key on
// { ownerType, ownerKey, endpointName, scenario }, but pre-feature deployments
// (the collection predates this feature under the old _dynamic.ts machinery)
// carry a unique index on the 3-field key without `scenario`. That old index is
// the STRICTER constraint: left in place it keeps rejecting a second scenario's
// window for the same endpoint with E11000, breaking the feature. A plain
// createIndex with the new key pattern would add a parallel index, not replace
// it — so introspect and drop the stale one first, then create the 4-field index
// with an explicit name so a future key-shape change fails loudly with
// IndexOptionsConflict instead of silently accumulating another parallel index.
async function ensureDynamicHistoryIndex(db: Db): Promise<void> {
  const collection = db.collection('dynamicHistory')
  // indexes() throws NamespaceNotFound (26) before the collection exists — on a
  // fresh DB there's no stale index to reconcile, so treat that as "none".
  const indexes = await collection.indexes().catch((err: unknown) => {
    if (err instanceof MongoServerError && err.code === 26) return []
    throw err
  })
  const stale = indexes.find(
    (index) =>
      JSON.stringify(index.key) ===
      JSON.stringify({ ownerType: 1, ownerKey: 1, endpointName: 1 }),
  )
  if (stale) await collection.dropIndex(stale.name as string)
  await collection.createIndex(
    { ownerType: 1, ownerKey: 1, endpointName: 1, scenario: 1 },
    { unique: true, name: 'dynamicHistory_owner_endpoint_scenario_unique' },
  )
  // Owner-less windows (an unmocked caller's profile ID) carry an `expiresAt`
  // and are reaped at that instant; rows for a real owner omit the field and
  // are never touched by a TTL index. Unlike the requestLogs TTL, the retention
  // window lives in the document rather than the index, so expireAfterSeconds
  // is a constant 0 and a changed RESOLVER_HISTORY_TTL_DURATION needs no index
  // migration — it just moves the next append's `expiresAt`.
  await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
}

// The sweeper removes an expired profile within about a minute; until then every
// read treats it as already gone.
function liveProfileFilter(now: Date) {
  return { $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] }
}

function profileExpired(profile: Pick<MockProfile, 'expiresAt'>, now: Date): boolean {
  return profile.expiresAt !== undefined && profile.expiresAt.getTime() <= now.getTime()
}

function ttlMs(ttl: string): number {
  const seconds = profileTtlSeconds(ttl)
  if (seconds === null) throw new Error(`invalid profile ttl "${ttl}"`)
  return seconds * 1000
}

export async function getProfile(
  db: Db,
  profileId: string,
  now = new Date(),
): Promise<MockProfile | null> {
  return db
    .collection<MockProfile>('mockProfiles')
    .findOne({ profileId, ...liveProfileFilter(now) }, { projection: { _id: 0 } })
}

/** A mocked request's profile lookup: also slides the expiry on every request. */
export async function getProfileForRequest(
  db: Db,
  profileId: string,
  now = new Date(),
): Promise<MockProfile | null> {
  return db
    .collection<MockProfile>('mockProfiles')
    .findOneAndUpdate(
      { profileId, ...liveProfileFilter(now) },
      [{ $set: { expiresAt: slidExpiresAtExpr(now) } }],
      { projection: { _id: 0 }, returnDocument: 'before' },
    )
}

// slideProfileExpiry as a pipeline expression: the ttl is parsed server-side so the read and the slide share one round trip.
function slidExpiresAtExpr(now: Date): Record<string, unknown> {
  const unitAt = { $subtract: [{ $strLenCP: '$ttl' }, 1] }
  const count = {
    $convert: { input: { $substrCP: ['$ttl', 0, unitAt] }, to: 'long', onError: null, onNull: null },
  }
  const unitMs = {
    $switch: {
      branches: Object.entries(TTL_UNIT_SECONDS).map(([unit, seconds]) => ({
        case: { $eq: [{ $substrCP: ['$ttl', unitAt, 1] }, unit] },
        then: seconds * 1000,
      })),
      default: null,
    },
  }
  return {
    $cond: [
      { $and: [{ $eq: [{ $type: '$ttl' }, 'string'] }, { $gt: ['$expiresAt', now] }] },
      { $max: ['$expiresAt', { $add: [now, { $multiply: [count, unitMs] }] }] },
      '$expiresAt',
    ],
  }
}

/**
 * Restarts a profile's expiry from `now` by its own stored `ttl`. Never adds an expiry, never revives an
 * expired profile, and never pulls an expiry earlier.
 */
export async function slideProfileExpiry(
  db: Db,
  profile: Pick<MockProfile, 'profileId' | 'ttl' | 'expiresAt'>,
  now = new Date(),
): Promise<void> {
  if (profile.ttl === undefined || profile.expiresAt === undefined) return
  const target = new Date(now.getTime() + ttlMs(profile.ttl))
  await db
    .collection<MockProfile>('mockProfiles')
    .updateOne(
      { profileId: profile.profileId, ttl: profile.ttl, expiresAt: { $gt: now } },
      { $max: { expiresAt: target } },
    )
}

export async function slideProfileExpiryById(
  db: Db,
  profileId: string,
  now = new Date(),
): Promise<void> {
  const profile = await getProfile(db, profileId, now)
  if (profile) await slideProfileExpiry(db, profile, now)
}

/**
 * Creates or replaces a profile. Its expiry follows `input.ttl` when given
 * (`false` removes it), else the profile's own stored `ttl`, else — for a new
 * profile — `defaultTtl`. A UI save passes neither, so it slides an existing
 * expiry and never adds one. An expired profile the sweeper hasn't reached yet
 * is purged first, so the save starts a new profile rather than reviving the old
 * one's progress, mappings and history.
 */
export async function upsertProfile(
  db: Db,
  input: {
    profileId: string
    displayName?: string
    endpointScenarios: Record<string, ScenarioSelection>
    ttl?: ProfileTtlRequest
  },
  options: { defaultTtl?: string | null; now?: Date } = {},
): Promise<{ created: boolean; changes: ProfileChange[] }> {
  const now = options.now ?? new Date()
  const collection = db.collection<MockProfile>('mockProfiles')
  let existing = await collection.findOne({ profileId: input.profileId })
  if (existing && profileExpired(existing, now)) {
    await purgeExpiredProfile(db, input.profileId, now)
    existing = null
  }
  const ttl =
    input.ttl === false
      ? null
      : (input.ttl ?? (existing ? (existing.ttl ?? null) : (options.defaultTtl ?? null)))

  const set: Record<string, unknown> = {
    endpointScenarios: input.endpointScenarios,
    modifiedAt: now,
  }
  if (input.displayName !== undefined) set.displayName = input.displayName
  if (ttl !== null) {
    set.ttl = ttl
    set.expiresAt = new Date(now.getTime() + ttlMs(ttl))
  }
  const result = await collection.updateOne(
    { profileId: input.profileId },
    {
      $set: set,
      $setOnInsert: { profileId: input.profileId, createdAt: now },
      ...(ttl === null ? { $unset: { ttl: '', expiresAt: '' } } : {}),
    },
    { upsert: true },
  )
  // The profile now exists, so any mapping captured for this ID while it did not
  // must stop being ephemeral. Clearing the expiry here rather than waiting for
  // the next capture to do it means a mapping captured before the profile was
  // created cannot expire out from under it — a gap dynamicHistory still has.
  await db
    .collection<ProfileKeyMapping>('profileKeyMappings')
    .updateMany(
      { profileId: input.profileId, expiresAt: { $exists: true } },
      { $unset: { expiresAt: '' } },
    )
  const changes = profileChanges(existing, {
    displayName: input.displayName ?? existing?.displayName,
    endpointScenarios: input.endpointScenarios,
    ttl: ttl ?? undefined,
  })
  return { created: result.upsertedCount > 0, changes }
}

export async function listProfiles(db: Db, limit = 20, now = new Date()): Promise<MockProfile[]> {
  return db
    .collection<MockProfile>('mockProfiles')
    .find(liveProfileFilter(now), { projection: { _id: 0 } })
    .sort({ modifiedAt: -1 })
    .limit(limit)
    .toArray()
}

/** Where the previous page of {@link listProfilesPage} ended. */
export interface ProfilePageCursor {
  modifiedAt: Date
  profileId: string
}

/**
 * Live profiles, most recently modified first, one page at a time, narrowed to
 * `query` when given. `profileId` breaks ties, so a bulk save — which gives every
 * profile in the batch the same `modifiedAt` — still pages without skipping or
 * repeating a row. Each profile carries its latest request-log timestamp, looked
 * up only for the rows on the page.
 */
export async function listProfilesPage(
  db: Db,
  options: { after?: ProfilePageCursor; limit: number; query?: string; now?: Date },
): Promise<{ profiles: ProfileListEntry[]; next: ProfilePageCursor | null }> {
  const now = options.now ?? new Date()
  const found = await db
    .collection<MockProfile>('mockProfiles')
    .aggregate<MockProfile & { lastRequest: Array<{ ts: Date }> }>([
      { $match: profileListFilter(now, options.query, options.after) },
      { $sort: { modifiedAt: -1, profileId: 1 } },
      { $limit: options.limit + 1 },
      {
        $lookup: {
          from: 'requestLogs',
          localField: 'profileId',
          foreignField: 'profileId',
          pipeline: [
            { $match: { kind: 'request' } },
            { $sort: { ts: -1 } },
            { $limit: 1 },
            { $project: { _id: 0, ts: 1 } },
          ],
          as: 'lastRequest',
        },
      },
      { $project: { _id: 0 } },
    ])
    .toArray()
  const profiles = found.slice(0, options.limit).map(({ lastRequest, ...profile }) => ({
    ...profile,
    ...(lastRequest[0] && { lastUsedAt: lastRequest[0].ts }),
  }))
  const last = profiles[profiles.length - 1]
  const next =
    found.length > options.limit && last
      ? { modifiedAt: last.modifiedAt, profileId: last.profileId }
      : null
  return { profiles, next }
}

/** How many live profiles there are, or how many match `query`. */
export async function countProfiles(
  db: Db,
  options: { query?: string; now?: Date } = {},
): Promise<number> {
  return db
    .collection<MockProfile>('mockProfiles')
    .countDocuments(profileListFilter(options.now ?? new Date(), options.query))
}

/** A home-list profile, with when a request last used it if the request log still holds one. */
export interface ProfileListEntry extends MockProfile {
  lastUsedAt?: Date
}

function profileListFilter(now: Date, query: string | undefined, after?: ProfilePageCursor) {
  const search = query?.trim()
  return {
    $and: [
      liveProfileFilter(now),
      ...(search ? [profileSearchFilter(search)] : []),
      ...(after
        ? [
            {
              $or: [
                { modifiedAt: { $lt: after.modifiedAt } },
                { modifiedAt: after.modifiedAt, profileId: { $gt: after.profileId } },
              ],
            },
          ]
        : []),
    ],
  }
}

/**
 * A profile ID prefix (case-sensitive, so the unique index serves it) or whole
 * words of the ID or display name through the text index. Each word goes in as
 * a quoted phrase, which makes every word required and disarms `$text` syntax
 * such as a leading `-` for negation.
 */
function profileSearchFilter(query: string) {
  const words = query
    .split(/\s+/)
    .map((word) => word.replaceAll('"', '').replace(/^-+/, ''))
    .filter(Boolean)
  return {
    $or: [
      { profileId: { $regex: `^${escapeRegex(query)}` } },
      ...(words.length > 0
        ? [{ $text: { $search: words.map((word) => `"${word}"`).join(' ') } }]
        : []),
    ],
  }
}


/** IDs of every live profile, or only of those among `among` when given. */
export async function listProfileIds(
  db: Db,
  options: { among?: readonly string[]; now?: Date } = {},
): Promise<string[]> {
  const now = options.now ?? new Date()
  const filter = options.among
    ? { profileId: { $in: [...options.among] }, ...liveProfileFilter(now) }
    : liveProfileFilter(now)
  const docs = await db
    .collection<MockProfile>('mockProfiles')
    .find(filter, { projection: { _id: 0, profileId: 1 } })
    .toArray()
  return docs.map((doc) => doc.profileId)
}

export async function deleteProfile(db: Db, profileId: string): Promise<void> {
  await db.collection<MockProfile>('mockProfiles').deleteOne({ profileId })
  await deleteProfileState(db, profileId)
  await db.collection('requestLogs').deleteMany({ profileId })
}

async function deleteProfileState(db: Db, profileId: string): Promise<void> {
  await db.collection<ProfileKeyMapping>('profileKeyMappings').deleteMany({ profileId })
  await db.collection<ScenarioProgress>('scenarioProgress').deleteMany({ profileId })
  await db.collection('dynamicHistory').deleteMany({ ownerType: 'profile', ownerKey: profileId })
}

// The delete is conditional on the profile still being expired, so a sweeper in
// another instance, or a PUT that already recreated it, makes this a no-op.
// Request logs are kept: they age out through REQUEST_LOG_TTL_DURATION.
async function purgeExpiredProfile(db: Db, profileId: string, now: Date): Promise<boolean> {
  const { deletedCount } = await db
    .collection<MockProfile>('mockProfiles')
    .deleteOne({ profileId, expiresAt: { $lte: now } })
  if (deletedCount === 0) return false
  // A PUT may have recreated the profile since the delete; its state is new, not the expired one's.
  const recreated = await db.collection<MockProfile>('mockProfiles').countDocuments({ profileId })
  if (recreated === 0) await deleteProfileState(db, profileId)
  return true
}

/** Deletes every expired profile with its mappings, progress and history; returns how many. */
export async function sweepExpiredProfiles(db: Db, now = new Date()): Promise<number> {
  const expired = await db
    .collection<MockProfile>('mockProfiles')
    .find({ expiresAt: { $lte: now } }, { projection: { _id: 0, profileId: 1 } })
    .toArray()
  let swept = 0
  for (const { profileId } of expired) {
    if (await purgeExpiredProfile(db, profileId, now)) swept++
  }
  return swept
}

/**
 * Atomically records one served call against a scenario sequence and returns
 * the 1-based call number. Progress is keyed to the exact steps array: when
 * the saved sequence changes, the counter restarts at 1 without an explicit
 * reset.
 */
export async function advanceScenarioProgress(
  db: Db,
  profileId: string,
  endpointSlug: string,
  steps: string[],
): Promise<number> {
  try {
    return await advanceScenarioProgressOnce(db, profileId, endpointSlug, steps)
  } catch (err) {
    // Two concurrent first calls can both take the upsert-insert path; the
    // loser lands here and retries as a plain update against the winner's doc.
    if (!(err instanceof MongoServerError) || err.code !== 11000) throw err
    return advanceScenarioProgressOnce(db, profileId, endpointSlug, steps)
  }
}

async function advanceScenarioProgressOnce(
  db: Db,
  profileId: string,
  endpointSlug: string,
  steps: string[],
): Promise<number> {
  const now = new Date()
  const doc = await db.collection<ScenarioProgress>('scenarioProgress').findOneAndUpdate(
    { profileId, endpointName: endpointSlug },
    [
      {
        $set: {
          served: {
            $cond: [
              { $eq: ['$steps', { $literal: steps }] },
              { $add: [{ $ifNull: ['$served', 0] }, 1] },
              1,
            ],
          },
          steps: { $literal: steps },
          createdAt: { $ifNull: ['$createdAt', now] },
          modifiedAt: now,
        },
      },
    ],
    { upsert: true, returnDocument: 'after' },
  )
  if (!doc) throw new Error('scenario progress upsert returned no document')
  return doc.served
}

export async function getScenarioProgress(db: Db, profileId: string): Promise<ScenarioProgress[]> {
  return db
    .collection<ScenarioProgress>('scenarioProgress')
    .find({ profileId }, { projection: { _id: 0 } })
    .toArray()
}

export async function resetScenarioProgress(
  db: Db,
  profileId: string,
  endpointSlug?: string,
): Promise<void> {
  await db
    .collection<ScenarioProgress>('scenarioProgress')
    .deleteMany(endpointSlug === undefined ? { profileId } : { profileId, endpointName: endpointSlug })
}

export async function getProfileKeyMapping(
  db: Db,
  namespace: string,
  key: string,
): Promise<ProfileKeyMapping | null> {
  return db
    .collection<ProfileKeyMapping>('profileKeyMappings')
    .findOne({ namespace, key }, { projection: { _id: 0 } })
}

// A row past its `expiresAt` is treated as already gone. Mongo's TTL monitor only
// sweeps about once a minute, so without this an orphan keeps winning conflicts —
// and blocking its key for a real profile — for up to a minute after it expired,
// which is the exact failure this TTL exists to end.
// An ephemeral mapping is never unchanged: every capture slides its expiry.
function claimUnchanged(
  doc: ProfileKeyMapping,
  input: ProfileKeyMappingCaptureInput,
  ttlSeconds: number | null,
): boolean {
  return (
    ttlSeconds === null &&
    doc.expiresAt === undefined &&
    doc.profileId === input.profileId &&
    doc.capturedBy.system === input.capturedBy.system &&
    doc.capturedBy.endpoint === input.capturedBy.endpoint
  )
}

function mappingExpired(doc: ProfileKeyMapping, now: Date): boolean {
  return doc.expiresAt !== undefined && doc.expiresAt.getTime() <= now.getTime()
}

export async function captureProfileKeyMapping(
  db: Db,
  input: ProfileKeyMappingCaptureInput,
): Promise<void> {
  const collection = db.collection<ProfileKeyMapping>('profileKeyMappings')
  const now = new Date()
  const filter = { namespace: input.namespace, key: input.key }
  const ttlSeconds = input.ephemeralTtlSeconds ?? null
  // An owner-less capture slides its expiry forward on every touch; a capture
  // whose profile exists clears any `expiresAt` left from before it existed, so
  // the mapping stops being ephemeral the moment it acquires a real owner.
  const expiry =
    ttlSeconds === null
      ? { $unset: { expiresAt: '' as const } }
      : { $set: { expiresAt: new Date(now.getTime() + ttlSeconds * 1000) } }

  const claim = async (previousProfileId: string | undefined): Promise<void> => {
    await collection.updateOne(filter, {
      $set: {
        profileId: input.profileId,
        capturedBy: input.capturedBy,
        modifiedAt: now,
        // Taking over an expired row from a different profile mints a new
        // mapping, so its lifetime starts now rather than inheriting the
        // orphan's createdAt.
        ...(previousProfileId === input.profileId ? {} : { createdAt: now }),
        ...('$set' in expiry ? expiry.$set : {}),
      },
      ...('$unset' in expiry ? { $unset: expiry.$unset } : {}),
    })
  }

  // Rejects only a *live* mapping held by someone else; an expired one, or one
  // whose owning profile has expired, is claimable, exactly as if the TTL
  // monitor or the profile sweeper had already removed it.
  const rejectIfHeld = async (doc: ProfileKeyMapping): Promise<void> => {
    if (doc.profileId === input.profileId || mappingExpired(doc, now)) return
    const owner = await db
      .collection<MockProfile>('mockProfiles')
      .findOne({ profileId: doc.profileId }, { projection: { _id: 0, expiresAt: 1 } })
    if (!owner || !profileExpired(owner, now)) {
      throw new ProfileKeyMappingConflictError(
        input.namespace,
        input.key,
        doc.profileId,
        input.profileId,
      )
    }
  }

  const existing = await collection.findOne(filter, { projection: { _id: 0 } })
  if (existing) {
    await rejectIfHeld(existing)
    if (claimUnchanged(existing, input, ttlSeconds)) return
    await claim(existing.profileId)
    return
  }

  try {
    await collection.insertOne({
      namespace: input.namespace,
      key: input.key,
      profileId: input.profileId,
      capturedBy: input.capturedBy,
      createdAt: now,
      modifiedAt: now,
      ...(ttlSeconds === null ? {} : { expiresAt: new Date(now.getTime() + ttlSeconds * 1000) }),
    })
  } catch (err) {
    if (!(err instanceof MongoServerError) || err.code !== 11000) throw err
    const raced = await collection.findOne(filter, { projection: { _id: 0 } })
    if (!raced) throw err
    await rejectIfHeld(raced)
    await claim(raced.profileId)
  }
}

export async function getGlobalMockScenario(
  db: Db,
  system: string,
  endpoint: string,
): Promise<GlobalMockScenario | null> {
  return db
    .collection<GlobalMockScenario>('globalMockScenarios')
    .findOne({ system, endpoint }, { projection: { _id: 0 } })
}

export async function listGlobalMockScenarios(db: Db): Promise<GlobalMockScenario[]> {
  return db
    .collection<GlobalMockScenario>('globalMockScenarios')
    .find({}, { projection: { _id: 0 } })
    .sort({ modifiedAt: -1 })
    .toArray()
}

export async function upsertGlobalMockScenario(
  db: Db,
  input: GlobalMockScenarioInput,
): Promise<void> {
  const now = new Date()
  await db.collection<GlobalMockScenario>('globalMockScenarios').updateOne(
    { system: input.system, endpoint: input.endpoint },
    {
      $set: { scenario: input.scenario, modifiedAt: now },
      $setOnInsert: {
        system: input.system,
        endpoint: input.endpoint,
        createdAt: now,
      },
    },
    { upsert: true },
  )
}

export async function clearGlobalMockScenario(
  db: Db,
  system: string,
  endpoint: string,
): Promise<void> {
  await db.collection<GlobalMockScenario>('globalMockScenarios').deleteOne({ system, endpoint })
  // Mirror deleteProfile's cleanup: clearing a global selection is the
  // deletion-equivalent, so drop the endpoint's orphaned dynamic history.
  await db
    .collection('dynamicHistory')
    .deleteMany({ ownerType: 'global', ownerKey: system, endpointName: endpoint })
}
