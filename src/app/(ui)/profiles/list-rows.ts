import type { Catalog } from '../../../lib/catalog/types'
import { formatExpiresIn, formatUtc } from '../../../lib/format'
import { staleScenarios } from '../../../lib/profiles/stale'
import { listProfilesPage, type MockProfile } from '../../../lib/profiles/store'
import type { Db } from 'mongodb'

export const PROFILE_PAGE_SIZE = 50

/** One home-list row, already formatted on the server. */
export interface ProfileRow {
  profileId: string
  displayName: string | null
  modified: string
  modifiedAtMs: number
  createdAtMs: number
  expiry: string | null
  needsUpdate: boolean
}

export interface ProfileRowCursor {
  modifiedAtMs: number
  profileId: string
}

export interface ProfileRowsPage {
  rows: ProfileRow[]
  next: ProfileRowCursor | null
}

function toRow(profile: MockProfile, catalog: Catalog, now: Date): ProfileRow {
  return {
    profileId: profile.profileId,
    displayName: profile.displayName ?? null,
    modified: formatUtc(profile.modifiedAt),
    modifiedAtMs: profile.modifiedAt.getTime(),
    createdAtMs: profile.createdAt.getTime(),
    expiry: profile.expiresAt ? formatExpiresIn(profile.expiresAt, now) : null,
    needsUpdate: Object.keys(staleScenarios(profile, catalog)).length > 0,
  }
}

export async function loadProfileRows(
  db: Db,
  catalog: Catalog,
  after: ProfileRowCursor | null,
  now = new Date(),
): Promise<ProfileRowsPage> {
  const { profiles, next } = await listProfilesPage(db, {
    after: after ? { modifiedAt: new Date(after.modifiedAtMs), profileId: after.profileId } : undefined,
    limit: PROFILE_PAGE_SIZE,
    now,
  })
  return {
    rows: profiles.map((profile) => toRow(profile, catalog, now)),
    next: next ? { modifiedAtMs: next.modifiedAt.getTime(), profileId: next.profileId } : null,
  }
}
