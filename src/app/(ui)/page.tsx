import Link from 'next/link'
import { cookies } from 'next/headers'
import { Page } from '@/app/components/Page'
import { Button } from '@/app/components/ui/button'
import { EmptyState } from '@/app/components/ui/empty-state'
import { parseProfileFlash, PROFILE_FLASH_COOKIE } from '../../lib/profiles/flash'
import { countProfiles, getDb } from '../../lib/profiles/store'
import { getRuntime } from '../../lib/runtime'
import { loadProfileRows } from './profiles/list-rows'
import { ProfileFlashBanner, ProfileFlashProvider } from './profiles/ProfileFlash'
import { ProfileList } from './profiles/ProfileList'
import { ProfileSearch } from './profiles/ProfileSearch'
import { normalizeProfileQuery } from './profiles/search-query'

export const dynamic = 'force-dynamic'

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
      <Page
        tab="Profiles"
        title="Mock profiles"
        count={
          total > 0 ? (
            <span aria-label={`${total} ${profilesWord(total)}`} data-profile-count>
              {total}
            </span>
          ) : undefined
        }
        actions={
          <Button asChild variant="primary">
            <Link href="/profiles/new">Create new profile</Link>
          </Button>
        }
      >
        <div className="grid gap-space-4">
          <ProfileFlashBanner />
          {total === 0 ? (
            <EmptyState
              title="No profiles filed yet"
              action={
                <Button asChild>
                  <Link href="/profiles/new">Create new profile</Link>
                </Button>
              }
            >
              Create a profile to choose mock scenarios per endpoint.
            </EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-space-4 gap-y-space-2">
                <ProfileSearch query={query ?? ''} />
                {query && matching !== null && (
                  <p
                    className="font-mono text-label text-ink-muted"
                    role="status"
                    data-profile-search-count
                  >
                    {matching} of {total} {profilesWord(total)} {matching === 1 ? 'matches' : 'match'}
                  </p>
                )}
              </div>
              {query && page.rows.length === 0 ? (
                <EmptyState title={<>Nothing matches &ldquo;{query}&rdquo;</>}>
                  No profile ID or display name contains it.
                </EmptyState>
              ) : (
                <ProfileList key={query ?? ''} initialRows={page.rows} initialNext={page.next} query={query} />
              )}
            </>
          )}
        </div>
      </Page>
    </ProfileFlashProvider>
  )
}
