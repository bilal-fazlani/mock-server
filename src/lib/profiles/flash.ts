import { profileCount } from './bulk-ids'

/** One-time message from a profile save or delete to the profile list. */
export const PROFILE_FLASH_COOKIE = 'mock-profile-flash'

/** How many skipped IDs a bulk flash names; the rest are only counted. */
export const FLASH_SKIPPED_SHOWN = 5

export type ProfileFlash =
  | {
      kind: 'saved'
      /** The save's modifiedAt in epoch ms: marks the row it wrote. */
      at: number
      profileId: string
      created: boolean
    }
  | {
      kind: 'bulk'
      at: number
      created: number
      overwritten: number
      skipped: string[]
      skippedCount: number
    }
  | {
      kind: 'deleted'
      at: number
      profileId: string
      /** The profile's modifiedAt in epoch ms: where its row was filed. Absent when it was already gone. */
      modifiedAt?: number
    }

export function serializeProfileFlash(flash: ProfileFlash): string {
  return JSON.stringify(
    flash.kind === 'bulk' ? { ...flash, skipped: flash.skipped.slice(0, FLASH_SKIPPED_SHOWN) } : flash,
  )
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

/** Null for a missing, stale-shaped or tampered cookie: the list then shows no flash. */
export function parseProfileFlash(raw: string | undefined): ProfileFlash | null {
  if (!raw) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (!isCount(v.at)) return null
  if (v.kind === 'saved' && typeof v.profileId === 'string' && typeof v.created === 'boolean') {
    return { kind: 'saved', at: v.at, profileId: v.profileId, created: v.created }
  }
  if (v.kind === 'deleted' && typeof v.profileId === 'string') {
    return {
      kind: 'deleted',
      at: v.at,
      profileId: v.profileId,
      ...(isCount(v.modifiedAt) && { modifiedAt: v.modifiedAt }),
    }
  }
  if (
    v.kind === 'bulk' &&
    isCount(v.created) &&
    isCount(v.overwritten) &&
    isCount(v.skippedCount) &&
    Array.isArray(v.skipped) &&
    v.skipped.every((id) => typeof id === 'string')
  ) {
    return {
      kind: 'bulk',
      at: v.at,
      created: v.created,
      overwritten: v.overwritten,
      skipped: (v.skipped as string[]).slice(0, FLASH_SKIPPED_SHOWN),
      skippedCount: v.skippedCount,
    }
  }
  return null
}

export function profileFlashMessage(flash: ProfileFlash): string {
  if (flash.kind === 'saved') return `${flash.created ? 'Created' : 'Saved'} ${flash.profileId}.`
  if (flash.kind === 'deleted') return `Deleted ${flash.profileId}.`
  const { created, overwritten, skipped, skippedCount } = flash
  const parts =
    created === 0 && overwritten > 0
      ? [`Overwrote ${profileCount(overwritten)}.`]
      : [`Created ${profileCount(created)}.`]
  if (created > 0 && overwritten > 0) parts.push(`Overwrote ${overwritten} that already existed.`)
  if (skippedCount > 0) {
    const more = skippedCount - skipped.length
    const named = skipped.join(', ') + (more > 0 ? ` and ${more} more` : '')
    parts.push(`Skipped ${skippedCount} that already existed: ${named}.`)
  }
  return parts.join(' ')
}
