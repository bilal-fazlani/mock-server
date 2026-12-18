import { notFound } from 'next/navigation'
import { formatExpiresIn, formatUtc } from '../../../../lib/format'
import { listLogSummaries } from '../../../../lib/logs/store'
import { getDb, getProfile, getScenarioProgress } from '../../../../lib/profiles/store'
import type { MockProfile, ScenarioProgress } from '../../../../lib/profiles/store'
import { getRuntime } from '../../../../lib/runtime'
import { logLabels } from '../../logs/labels'
import { toLogSummaryView } from '../../logs/types'
import { ProfileForm } from '../ProfileForm'
import { ProfilePage } from '../ProfilePage'
import { RecentActivity } from '../RecentActivity'

export const dynamic = 'force-dynamic'

const profileFormId = 'profile-form'

export default async function ProfileDetailPage({
  params,
}: {
  params: Promise<{ profileId: string }>
}) {
  const { profileId } = await params
  const db = await getDb()
  const runtime = getRuntime()
  const now = new Date()
  const profile = await getProfile(db, decodeURIComponent(profileId), now)
  if (!profile) notFound()
  const [progress, recentLogs] = await Promise.all([
    getScenarioProgress(db, profile.profileId),
    // Summaries, matching what the component's poll receives — the rows never
    // read payloads, and an expanded row fetches its own full entry.
    listLogSummaries(db, { profileId: profile.profileId, limit: 10 }),
  ])
  return (
    <ProfilePage
      title={profile.displayName ?? profile.profileId}
      profileId={profile.profileId}
      meta={[
        `Created ${formatUtc(profile.createdAt)}`,
        `Modified ${formatUtc(profile.modifiedAt)}`,
        ...(profile.expiresAt ? [formatExpiresIn(profile.expiresAt, now)] : []),
      ].join(' · ')}
      formId={profileFormId}
      passthroughAsDefault={runtime.passthroughAsDefault}
    >
      <div className="grid gap-4">
        <ProfileForm
          catalog={runtime.catalog}
          profile={profile}
          passthroughAsDefault={runtime.passthroughAsDefault}
          scenarioProgress={progressByEndpoint(profile, progress)}
          formId={profileFormId}
          env={process.env}
        />
        <RecentActivity
          profileId={profile.profileId}
          initialEntries={recentLogs.map(toLogSummaryView)}
          labels={logLabels(runtime.catalog)}
        />
      </div>
    </ProfilePage>
  )
}

// Progress only counts against the sequence the profile currently stores;
// a counter left over from an older sequence restarts on the next call.
function progressByEndpoint(
  profile: MockProfile,
  progress: ScenarioProgress[],
): Record<string, number> {
  const byEndpoint: Record<string, number> = {}
  for (const p of progress) {
    const selection = profile.endpointScenarios[p.endpointName]
    if (Array.isArray(selection) && JSON.stringify(selection) === JSON.stringify(p.steps)) {
      byEndpoint[p.endpointName] = p.served
    }
  }
  return byEndpoint
}
