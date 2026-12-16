import { PROFILE_TTL_RULE, profileTtlSeconds } from '../../../lib/config'
import { ControlApiError } from '../../../lib/control-api/errors'
import { resetDynamicHistory } from '../../../lib/dynamic/history-store'
import { writeAdminLog } from '../../../lib/logs/admin-log'
import {
  InvalidScenarioSelectionError,
  parseEndpointScenariosFromJson,
} from '../../../lib/profiles/api-scenarios'
import {
  deleteProfile as deleteStoredProfile,
  getDb,
  getProfile as getStoredProfile,
  resetScenarioProgress,
  slideProfileExpiryById,
  upsertProfile,
  type ProfileTtlRequest,
} from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { implicitScenario } from '../../../lib/scenarios'

type StoredProfile = NonNullable<Awaited<ReturnType<typeof getStoredProfile>>>

export interface ProfileUpsert {
  displayName?: unknown
  endpointScenarios?: unknown
  ttl?: unknown
}

export async function getProfile(profileId: string): Promise<StoredProfile> {
  const profile = await getStoredProfile(await getDb(), profileId)
  if (!profile) throw new ControlApiError('not_found', 'profile_not_found')
  return profile
}

export async function putProfile(profileId: string, raw: ProfileUpsert | null): Promise<StoredProfile | null> {
  let ttl: ProfileTtlRequest | undefined
  if (raw?.ttl !== undefined) {
    if (raw.ttl !== false && (typeof raw.ttl !== 'string' || profileTtlSeconds(raw.ttl) === null)) {
      throw new ControlApiError(
        `ttl must be ${PROFILE_TTL_RULE} like "30m", "24h" or "7d", or false`,
        'invalid_ttl',
      )
    }
    ttl = raw.ttl
  }

  const { catalog, passthroughAsDefault, profileApiTtl } = getRuntime()
  let endpointScenarios
  try {
    endpointScenarios = parseEndpointScenariosFromJson(
      raw?.endpointScenarios ?? {},
      catalog,
      implicitScenario(passthroughAsDefault),
    )
  } catch (err) {
    if (err instanceof InvalidScenarioSelectionError) {
      throw new ControlApiError(err.message, 'invalid_scenario_selection')
    }
    throw err
  }

  const displayName =
    typeof raw?.displayName === 'string' && raw.displayName.trim() !== ''
      ? raw.displayName.trim()
      : undefined

  const db = await getDb()
  const { changes, created } = await upsertProfile(
    db,
    { profileId, displayName, endpointScenarios, ttl },
    { defaultTtl: profileApiTtl },
  )
  await writeAdminLog(db, profileId, 'profile_saved', { changes, created })
  return getStoredProfile(db, profileId)
}

export async function resetProfile(profileId: string, endpoint?: string): Promise<void> {
  const db = await getDb()
  await resetScenarioProgress(db, profileId, endpoint)
  await resetDynamicHistory(db, 'profile', profileId, endpoint)
  await slideProfileExpiryById(db, profileId)
  await writeAdminLog(db, profileId, 'progress_reset', { endpoint })
}

export async function deleteProfile(profileId: string): Promise<void> {
  await deleteStoredProfile(await getDb(), profileId)
}
