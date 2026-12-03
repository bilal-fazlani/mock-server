import { notFound } from 'next/navigation'
import { formatExpiresIn, formatUtc } from '../../../../lib/format'
import { listLogSummaries } from '../../../../lib/logs/store'
import { getDb, getProfile, getScenarioProgress } from '../../../../lib/profiles/store'
import type { MockProfile, ScenarioProgress } from '../../../../lib/profiles/store'
import { getRuntime } from '../../../../lib/runtime'
import { toLogSummaryView } from '../../logs/types'
import { ProfileForm } from '../ProfileForm'
import { ProfilePageHeader } from '../ProfilePageHeader'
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
  const captureSelectorLabels = Object.fromEntries(
    runtime.catalog.systems.flatMap((s) =>
      s.endpoints.flatMap((e) =>
        (e.captureProfileKeys ?? []).map((capture) => [
          `${s.slug}/${e.slug}/${capture.namespace}`,
          capture.keySelector,
        ]),
      ),
    ),
  )
  return (
    <main className="grid gap-4">
      <ProfilePageHeader
        title={profile.displayName ?? profile.profileId}
        profileId={profile.profileId}
        meta={[
          `Created ${formatUtc(profile.createdAt)}`,
          `Modified ${formatUtc(profile.modifiedAt)}`,
          ...(profile.expiresAt ? [formatExpiresIn(profile.expiresAt, now)] : []),
        ].join(' · ')}
        formId={profileFormId}
        passthroughAsDefault={runtime.passthroughAsDefault}
      />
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
        systemLabels={Object.fromEntries(runtime.catalog.systems.map((s) => [s.slug, s.displayName]))}
        systemPorts={Object.fromEntries(runtime.catalog.systems.map((s) => [s.slug, s.port]))}
        scenarioLabels={Object.fromEntries(
          runtime.catalog.systems.flatMap((s) =>
            s.endpoints.flatMap((e) =>
              Object.entries(e.scenarios).map(([scenario, meta]) => [
                `${s.slug}/${e.slug}/${scenario}`,
                meta.displayName,
              ]),
            ),
          ),
        )}
        captureSelectorLabels={captureSelectorLabels}
      />
    </main>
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
