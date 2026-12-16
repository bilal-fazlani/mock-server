import { getDb, listProfileIds } from '../../../../lib/profiles/store'
import { getRuntime } from '../../../../lib/runtime'
import { BulkProfileProvider } from '../BulkProfileMode'
import { ProfileForm } from '../ProfileForm'
import { ProfilePageHeader } from '../ProfilePageHeader'
import { normalizeProfileQuery } from '../search-query'

// Render per request: the form's scenario options and implicit-scenario
// preselection come from runtime env (PASSTHROUGH_AS_DEFAULT) and the runtime
// catalog. Without this, `next build` prerenders the page with build-time
// values baked in.
export const dynamic = 'force-dynamic'

const profileFormId = 'profile-form'

export default async function NewProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const initialProfileId = normalizeProfileQuery((await searchParams).profileId)
  const existingProfileIds = await listProfileIds(await getDb())
  return (
    <BulkProfileProvider existingProfileIds={existingProfileIds}>
      <main className="grid gap-4">
        <ProfilePageHeader
          title="New mock profile"
          bulkTitle="New mock profiles"
          formId={profileFormId}
          passthroughAsDefault={getRuntime().passthroughAsDefault}
        />
        <ProfileForm
          catalog={getRuntime().catalog}
          passthroughAsDefault={getRuntime().passthroughAsDefault}
          formId={profileFormId}
          env={process.env}
          initialProfileId={initialProfileId}
        />
      </main>
    </BulkProfileProvider>
  )
}
