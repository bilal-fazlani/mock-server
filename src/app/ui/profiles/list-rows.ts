import type { Catalog } from '../../../lib/catalog/types'
import { formatAgo, formatExpiresIn, formatUtc } from '../../../lib/format'
import { staleScenarios } from '../../../lib/profiles/stale'
import { listProfilesPage, type ProfileListEntry } from '../../../lib/profiles/store'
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
  /** `5m ago`, or null when the request log holds no request for the profile. */
  lastUsed: string | null
  lastUsedAt: string | null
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

function toRow(profile: ProfileListEntry, catalog: Catalog, now: Date): ProfileRow {
  return {
    profileId: profile.profileId,
    displayName: profile.displayName ?? null,
    modified: formatUtc(profile.modifiedAt),
    modifiedAtMs: profile.modifiedAt.getTime(),
    createdAtMs: profile.createdAt.getTime(),
    expiry: profile.expiresAt ? formatExpiresIn(profile.expiresAt, now) : null,
    lastUsed: profile.lastUsedAt ? formatAgo(profile.lastUsedAt, now) : null,
    lastUsedAt: profile.lastUsedAt ? formatUtc(profile.lastUsedAt) : null,
    needsUpdate: Object.keys(staleScenarios(profile, catalog)).length > 0,
  }
}

export async function loadProfileRows(
  db: Db,
  catalog: Catalog,
  options: { after?: ProfileRowCursor | null; query?: string; now?: Date } = {},
): Promise<ProfileRowsPage> {
  const { after, query, now = new Date() } = options
  const { profiles, next } = await listProfilesPage(db, {
    after: after ? { modifiedAt: new Date(after.modifiedAtMs), profileId: after.profileId } : undefined,
    limit: PROFILE_PAGE_SIZE,
    query,
    now,
  })
  return {
    rows: profiles.map((profile) => toRow(profile, catalog, now)),
    next: next ? { modifiedAtMs: next.modifiedAt.getTime(), profileId: next.profileId } : null,
  }
}

