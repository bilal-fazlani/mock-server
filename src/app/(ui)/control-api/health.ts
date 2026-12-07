import { BUILD_INFO } from '../../../lib/build-info'
import { getDb } from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'

// Fail fast: the MongoDB driver's default server-selection timeout is 30s, far
// longer than the compose healthcheck's 5s window. Bound the check so a down
// Mongo yields a prompt 503 instead of a hung request.
const CHECK_TIMEOUT_MS = 3000

export type HealthReport =
  | { status: 'ok'; mongo: 'up'; version: string; sha: string }
  | { status: 'error'; mongo: 'unchecked' | 'down'; error: string; version: string; sha: string }

export async function checkHealth(): Promise<HealthReport> {
  const build = { version: BUILD_INFO.version, sha: BUILD_INFO.gitSha }
  try {
    getRuntime()
  } catch (err) {
    return { status: 'error', mongo: 'unchecked', error: errorMessage(err), ...build }
  }
  try {
    await withTimeout(pingMongo(), CHECK_TIMEOUT_MS)
    return { status: 'ok', mongo: 'up', ...build }
  } catch (err) {
    return { status: 'error', mongo: 'down', error: errorMessage(err), ...build }
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

async function pingMongo(): Promise<void> {
  const db = await getDb()
  await db.command({ ping: 1 })
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`health check timed out after ${ms}ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}
