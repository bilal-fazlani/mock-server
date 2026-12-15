import Link from 'next/link'
import { Button } from '@/app/components/ui/button'
import { parseBulkSaveResult } from '../../lib/profiles/bulk-ids'
import { BulkSaveBanner } from './profiles/BulkSaveBanner'
import { loadProfileRows } from './profiles/list-rows'
import { ProfileList } from './profiles/ProfileList'
import { getDb } from '../../lib/profiles/store'
import { getRuntime } from '../../lib/runtime'

export const dynamic = 'force-dynamic'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const bulkResult = parseBulkSaveResult(await searchParams)
  const page = await loadProfileRows(await getDb(), getRuntime().catalog, null)
  return (
    <main className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Mock profiles</h1>
        <Button asChild>
          <Link href="/ui/profiles/new">Create new profile</Link>
        </Button>
      </div>
      {bulkResult && <BulkSaveBanner result={bulkResult} />}
      {page.rows.length === 0 ? (
        <div className="grid gap-1 rounded-lg border border-dashed border-border bg-card px-5 py-10 text-center">
          <p>No profiles yet.</p>
          <p className="text-[0.9rem] text-muted-foreground">Create a profile to choose mock scenarios per endpoint.</p>
        </div>
      ) : (
        <ProfileList
          initialRows={page.rows}
          initialNext={page.next}
          justSavedAt={bulkResult?.at}
        />
      )}
    </main>
  )
}
