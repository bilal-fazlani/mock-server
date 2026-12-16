import Link from 'next/link'
import { Button } from '../../components/ui/button'
import { StickyPageHeader } from '../../components/StickyPageHeader'
import { DeleteProfileButton } from './DeleteProfileButton'
import { ProfileTitle, SaveProfileButton } from './BulkProfileMode'
import { MockAllPassthroughButton } from './MockAllPassthroughButton'

export function ProfilePageHeader({
  title,
  bulkTitle,
  profileId,
  meta,
  formId,
  passthroughAsDefault = false,
}: {
  title: string
  /** Title while the new-profile form is in bulk mode. */
  bulkTitle?: string
  profileId?: string
  meta?: string
  formId?: string
  /** PASSTHROUGH_AS_DEFAULT — offers the "Switch passthrough to mocks" button. */
  passthroughAsDefault?: boolean
}) {
  return (
    <>
      <StickyPageHeader>
        <Button asChild variant="secondary">
          <Link href="/ui">← All profiles</Link>
        </Button>
        <div className="flex min-w-0 flex-[1_1_320px] items-center">
          <ProfileTitle title={title} bulkTitle={bulkTitle} />
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {formId && passthroughAsDefault && <MockAllPassthroughButton formId={formId} />}
          {formId && <SaveProfileButton formId={formId} />}
          {profileId && (
            <DeleteProfileButton profileId={profileId} />
          )}
        </div>
      </StickyPageHeader>
      {meta && <p className="font-mono text-[0.85rem] text-muted-foreground">{meta}</p>}
    </>
  )
}
