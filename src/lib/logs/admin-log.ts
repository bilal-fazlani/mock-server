import type { Db } from 'mongodb'
import type { ProfileChange } from '../profiles/changes'
import { writeConsoleLog } from './console'
import { insertLogEntry, newLogId } from './store'

/**
 * Records an admin action (profile save / progress reset) as a log entry so it
 * shows in the logs view, regardless of whether the UI or the /ui/api routes
 * drove the change. Failures are swallowed — an admin action must not fail
 * because logging failed.
 */
export async function writeAdminLog(
  db: Db,
  profileId: string,
  adminAction: 'profile_saved' | 'progress_reset',
  details: { endpoint?: string; changes?: ProfileChange[]; created?: boolean } = {},
): Promise<void> {
  const { endpoint, changes, created } = details
  // A save that changed nothing is not worth a line in the log; creating a profile always is.
  if (adminAction === 'profile_saved' && changes?.length === 0 && !created) return
  try {
    await insertLogEntry(db, {
      logId: newLogId(),
      ts: new Date(),
      kind: 'admin',
      profileId,
      trace: {
        adminAction,
        ...(endpoint && { adminEndpoint: endpoint }),
        ...(changes && { profileChanges: changes }),
        ...(created && { profileCreated: true }),
      },
    })
  } catch (err) {
    writeConsoleLog(
      'warn',
      `[mock-log] failed to write admin log entry: ${err instanceof Error ? err.message : String(err)}`,
      { fields: { 'event.action': adminAction, 'mock.profileId': profileId } },
    )
  }
}
