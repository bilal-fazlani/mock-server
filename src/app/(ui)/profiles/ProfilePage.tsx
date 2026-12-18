import { Page } from '../../components/Page'
import { DeleteProfileButton } from './DeleteProfileButton'
import { ProfileTitle, SaveProfileButton } from './BulkProfileMode'
import { MockAllPassthroughButton } from './MockAllPassthroughButton'

export function ProfilePage({
  title,
  bulkTitle,
  profileId,
  meta,
  formId,
  passthroughAsDefault = false,
  children,
}: {
  title: string
  /** Title while the new-profile form is in bulk mode. */
  bulkTitle?: string
  profileId?: string
  meta?: string
  formId?: string
  /** PASSTHROUGH_AS_DEFAULT — offers the "Switch passthrough to mocks" button. */
  passthroughAsDefault?: boolean
  children?: React.ReactNode
}) {
  return (
    <Page
      tab="Profiles"
      dock
      back={{ href: '/', label: 'All profiles' }}
      title={<ProfileTitle title={title} bulkTitle={bulkTitle} />}
      actions={
        <>
          {formId && passthroughAsDefault && <MockAllPassthroughButton formId={formId} />}
          {profileId && <DeleteProfileButton profileId={profileId} />}
          {formId && <SaveProfileButton formId={formId} />}
        </>
      }
      meta={meta}
    >
      {children}
    </Page>
  )
}
