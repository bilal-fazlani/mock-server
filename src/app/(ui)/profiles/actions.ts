'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { resetDynamicHistory } from '../../../lib/dynamic/history-store'
import { writeAdminLog } from '../../../lib/logs/admin-log'
import {
  parseExistingProfilePolicy,
  parseProfileIdList,
  planBulkSave,
} from '../../../lib/profiles/bulk-ids'
import {
  FLASH_SKIPPED_SHOWN,
  PROFILE_FLASH_COOKIE,
  serializeProfileFlash,
  type ProfileFlash,
} from '../../../lib/profiles/flash'
import { parseEndpointScenarios } from '../../../lib/profiles/form'
import {
  deleteProfile,
  getDb,
  getProfile,
  listProfileIds,
  resetScenarioProgress,
  slideProfileExpiryById,
  upsertProfile,
} from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { implicitScenario } from '../../../lib/scenarios'
import { loadProfileRows, type ProfileRowsPage } from './list-rows'
import { normalizeProfileQuery } from './search-query'

export async function saveProfile(formData: FormData): Promise<void> {
  const displayName = String(formData.get('displayName') ?? '').trim() || undefined

  const { catalog, passthroughAsDefault } = getRuntime()
  const implicit = implicitScenario(passthroughAsDefault)
  const endpointScenarios = parseEndpointScenarios(formData, catalog, implicit)

  if (formData.has('profileIds')) {
    await setFlash(await saveProfiles(formData, displayName, endpointScenarios))
    redirect('/')
  }

  const profileId = String(formData.get('profileId') ?? '').trim() || crypto.randomUUID()
  const db = await getDb()
  const now = new Date()
  const { created, changes } = await upsertProfile(db, { profileId, displayName, endpointScenarios }, { now })
  await writeAdminLog(db, profileId, 'profile_saved', { changes, created })
  await setFlash({ kind: 'saved', at: now.getTime(), profileId, created })
  redirect('/')
}

async function saveProfiles(
  formData: FormData,
  displayName: string | undefined,
  endpointScenarios: ReturnType<typeof parseEndpointScenarios>,
): Promise<ProfileFlash> {
  const { ids } = parseProfileIdList(String(formData.get('profileIds') ?? ''))
  if (ids.length === 0) throw new Error('Enter at least one profile ID')

  const db = await getDb()
  const now = new Date()
  const existing = new Set(await listProfileIds(db, { among: ids, now }))
  const plan = planBulkSave(ids, existing, parseExistingProfilePolicy(formData.get('existing')))
  let created = 0
  for (const profileId of plan.save) {
    const saved = await upsertProfile(db, { profileId, displayName, endpointScenarios }, { now })
    if (saved.created) created++
    await writeAdminLog(db, profileId, 'profile_saved', { changes: saved.changes, created: saved.created })
  }
  return {
    kind: 'bulk',
    at: now.getTime(),
    created,
    overwritten: plan.save.length - created,
    skipped: plan.skipped.slice(0, FLASH_SKIPPED_SHOWN),
    skippedCount: plan.skipped.length,
  }
}

async function setFlash(flash: ProfileFlash): Promise<void> {
  const jar = await cookies()
  jar.set(PROFILE_FLASH_COOKIE, serializeProfileFlash(flash), {
    path: '/',
    maxAge: 60,
    sameSite: 'lax',
  })
}

export async function deleteProfileAction(formData: FormData): Promise<void> {
  const profileId = String(formData.get('profileId') ?? '').trim()
  if (!profileId) throw new Error('profileId is required')

  const db = await getDb()
  const filed = await getProfile(db, profileId)
  await deleteProfile(db, profileId)
  await setFlash({
    kind: 'deleted',
    at: Date.now(),
    profileId,
    ...(filed && { modifiedAt: filed.modifiedAt.getTime() }),
  })
  redirect('/')
}

export async function resetScenarioProgressAction(
  endpointSlug: string,
  formData: FormData,
): Promise<void> {
  const profileId = String(formData.get('profileId') ?? '').trim()
  if (!profileId || !endpointSlug) throw new Error('profileId and endpoint are required')

  const db = await getDb()
  await resetScenarioProgress(db, profileId, endpointSlug)
  await slideProfileExpiryById(db, profileId)
  await writeAdminLog(db, profileId, 'progress_reset', { endpoint: endpointSlug })
  revalidatePath(`/profiles/${encodeURIComponent(profileId)}`)
}

export async function resetDynamicHistoryAction(
  endpointSlug: string,
  formData: FormData,
): Promise<void> {
  const profileId = String(formData.get('profileId') ?? '').trim()
  if (!profileId || !endpointSlug) throw new Error('profileId and endpoint are required')

  const db = await getDb()
  await resetDynamicHistory(db, 'profile', profileId, endpointSlug)
  await slideProfileExpiryById(db, profileId)
  await writeAdminLog(db, profileId, 'progress_reset', { endpoint: endpointSlug })
  revalidatePath(`/profiles/${encodeURIComponent(profileId)}`)
}

export async function loadMoreProfilesAction(after: unknown, query?: unknown): Promise<ProfileRowsPage> {
  const cursor = after as { modifiedAtMs?: unknown; profileId?: unknown } | null
  if (
    typeof cursor?.modifiedAtMs !== 'number' ||
    !Number.isFinite(cursor.modifiedAtMs) ||
    typeof cursor.profileId !== 'string'
  ) {
    throw new Error('a profile list cursor is required')
  }
  return loadProfileRows(await getDb(), getRuntime().catalog, {
    after: { modifiedAtMs: cursor.modifiedAtMs, profileId: cursor.profileId },
    query: normalizeProfileQuery(query),
  })
}

/** The profile page to open when the search box holds exactly a live profile's ID. */
export async function findProfileByIdAction(query: unknown): Promise<string | null> {
  const profileId = normalizeProfileQuery(query)
  if (!profileId) return null
  const profile = await getProfile(await getDb(), profileId)
  return profile ? `/profiles/${encodeURIComponent(profile.profileId)}` : null
}
