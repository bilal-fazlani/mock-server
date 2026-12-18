import Link from 'next/link'
import { cookies } from 'next/headers'
import { Button } from '@/app/components/ui/button'
import { parseProfileFlash, PROFILE_FLASH_COOKIE } from '../../lib/profiles/flash'
import { countProfiles, getDb } from '../../lib/profiles/store'
import { getRuntime } from '../../lib/runtime'
import { loadProfileRows } from './profiles/list-rows'
import { ProfileFlashBanner, ProfileFlashProvider } from './profiles/ProfileFlash'
import { ProfileList } from './profiles/ProfileList'
import { ProfileSearch } from './profiles/ProfileSearch'
import { normalizeProfileQuery } from './profiles/search-query'

export const dynamic = 'force-dynamic'

const emptyStateClass =
  'grid gap-1 rounded-lg border border-dashed border-border bg-card px-5 py-10 text-center'

function profilesWord(count: number): string {
  return count === 1 ? 'profile' : 'profiles'
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = normalizeProfileQuery((await searchParams).q)
  const flash = parseProfileFlash((await cookies()).get(PROFILE_FLASH_COOKIE)?.value)
  const db = await getDb()
  const [page, total, matching] = await Promise.all([
    loadProfileRows(db, getRuntime().catalog, { query }),
    countProfiles(db),
    query ? countProfiles(db, { query }) : null,
  ])
  return (
    <ProfileFlashProvider flash={flash}>
      <main className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1>Mock profiles</h1>
            {total > 0 && (
              <span
                className="rounded-full border border-border px-2 text-[0.8rem] font-medium text-muted-foreground tabular-nums"
                aria-label={`${total} ${profilesWord(total)}`}
                data-profile-count
              >
                {total}
              </span>
            )}
          </div>
          <Button asChild variant="primary">
            <Link href="/profiles/new">Create new profile</Link>
          </Button>
        </div>
        <ProfileFlashBanner />
        {total === 0 ? (
          <div className={emptyStateClass}>
            <p>No profiles yet.</p>
            <p className="text-[0.9rem] text-muted-foreground">Create a profile to choose mock scenarios per endpoint.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <ProfileSearch query={query ?? ''} />
              {query && matching !== null && (
                <p className="text-[0.85rem] text-muted-foreground" role="status" data-profile-search-count>
                  {matching} of {total} {profilesWord(total)} {matching === 1 ? 'matches' : 'match'}
                </p>
              )}
            </div>
            {query && page.rows.length === 0 ? (
              <div className={emptyStateClass}>
                <p>No profiles match &ldquo;{query}&rdquo;.</p>
                {!/\s/.test(query) && (
                  <p className="text-[0.9rem]">
                    <Link href={`/profiles/new?profileId=${encodeURIComponent(query)}`}>
                      Create profile &ldquo;{query}&rdquo;
                    </Link>
                  </p>
                )}
              </div>
            ) : (
              <ProfileList key={query ?? ''} initialRows={page.rows} initialNext={page.next} query={query} />
            )}
          </>
        )}
      </main>
    </ProfileFlashProvider>
  )
}
