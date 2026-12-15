import Link from 'next/link'
import { Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { StickyPageHeader } from '../../components/StickyPageHeader'
import { deleteProfileAction } from './actions'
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
            <form action={deleteProfileAction} className="flex">
              <input type="hidden" name="profileId" value={profileId} />
              <Button
                type="submit"
                variant="outline"
                size="icon"
                aria-label="Delete profile"
                title="Delete profile"
                className="border-[rgba(217,45,32,0.45)] bg-card text-[#d92d20] hover:border-[#d92d20] hover:bg-[#d92d20] hover:text-white dark:border-[rgba(217,45,32,0.45)] dark:bg-card dark:hover:border-[#d92d20] dark:hover:bg-[#d92d20]"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </form>
          )}
        </div>
      </StickyPageHeader>
      {meta && <p className="font-mono text-[0.85rem] text-muted-foreground">{meta}</p>}
    </>
  )
}
