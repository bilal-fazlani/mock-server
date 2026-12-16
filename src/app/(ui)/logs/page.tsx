import { listLogSummaries } from '../../../lib/logs/store'
import { getDb, listProfiles } from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { LogsView } from './LogsView'
import { logLabels } from './labels'
import { logSearchListOptions, parseLogSearch } from './search'
import { toLogSummaryView } from './types'

export const dynamic = 'force-dynamic'

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const initialQuery = ((await searchParams).q ?? '').trim()
  const labels = logLabels(getRuntime().catalog)
  const search = parseLogSearch(initialQuery, labels.keyNamespaces)
  const db = await getDb()
  const runtime = getRuntime()
  const [entries, profiles] = await Promise.all([
    listLogSummaries(db, logSearchListOptions(search)),
    listProfiles(db, 100),
  ])
  const endpoints = runtime
    .catalog.systems.flatMap((s) =>
      s.endpoints.map((e) => ({
        name: e.slug,
        displayName: e.displayName,
        method: e.method,
        path: e.path,
      })),
    )
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
  return (
    <main className="grid gap-4" data-wide-page>
      <h1>Request logs</h1>
      <LogsView
        initialEntries={entries.map(toLogSummaryView)}
        options={{
          profiles: profiles.map((p) => ({ profileId: p.profileId, displayName: p.displayName })),
          endpoints,
          ...labels,
        }}
        initialQuery={initialQuery}
      />
    </main>
  )
}
