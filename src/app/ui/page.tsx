import Link from 'next/link'
import { cookies } from 'next/headers'
import { Button } from '@/app/components/ui/button'
import { parseProfileFlash, PROFILE_FLASH_COOKIE } from '../../lib/profiles/flash'
import { getDb } from '../../lib/profiles/store'
import { getRuntime } from '../../lib/runtime'
import { loadProfileRows } from './profiles/list-rows'
import { ProfileFlashBanner, ProfileFlashProvider } from './profiles/ProfileFlash'
import { ProfileList } from './profiles/ProfileList'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const flash = parseProfileFlash((await cookies()).get(PROFILE_FLASH_COOKIE)?.value)
  const page = await loadProfileRows(await getDb(), getRuntime().catalog, null)
  return (
    <ProfileFlashProvider flash={flash}>
      <main className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1>Mock profiles</h1>
          <Button asChild>
            <Link href="/ui/profiles/new">Create new profile</Link>
          </Button>
        </div>
        <ProfileFlashBanner />
        {page.rows.length === 0 ? (
          <div className="grid gap-1 rounded-lg border border-dashed border-border bg-card px-5 py-10 text-center">
            <p>No profiles yet.</p>
            <p className="text-[0.9rem] text-muted-foreground">Create a profile to choose mock scenarios per endpoint.</p>
          </div>
        ) : (
          <ProfileList initialRows={page.rows} initialNext={page.next} />
        )}
      </main>
    </ProfileFlashProvider>
  )
}
