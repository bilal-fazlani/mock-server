import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProfilePageHeader } from '../../src/app/(ui)/profiles/ProfilePageHeader'

describe('ProfilePageHeader', () => {
  it('renders profile metadata and a header delete icon button for existing profiles', () => {
    const html = renderToStaticMarkup(
      <ProfilePageHeader title="default" profileId="c1" meta="Created today" formId="profile-form" />,
    )

    expect(html).toContain('<h1 class="min-w-0 [overflow-wrap:anywhere]">default</h1>')
    expect(html).toContain('Created today')
    expect(html).toContain('form="profile-form"')
    expect(html).toContain('Save profile')
    expect(html).toContain('aria-label="Delete profile"')
    expect(html).toContain('title="Delete profile"')
    // The icon only opens the confirmation; the delete form lives in the dialog.
    expect(html).toContain('type="button" aria-label="Delete profile"')
    expect(html).not.toContain('name="profileId"')
  })

  it('omits the delete icon for new profiles', () => {
    const html = renderToStaticMarkup(
      <ProfilePageHeader title="New mock profile" formId="profile-form" />,
    )

    expect(html).toContain('<h1 class="min-w-0 [overflow-wrap:anywhere]">New mock profile</h1>')
    expect(html).toContain('Save profile')
    expect(html).not.toContain('aria-label="Delete profile"')
  })

  it('keeps profile actions in a sticky header', () => {
    const html = renderToStaticMarkup(
      <ProfilePageHeader title="default" profileId="c1" meta="Created today" formId="profile-form" />,
    )

    // header sticks to the top of its scroll container as a full-bleed band,
    // while its content spans the same max width as the form below it
    expect(html).toContain('sticky top-0 z-30')
    expect(html).toContain('mx-[calc(50%-50vw)]')
    // That alignment comes from the content wrapper mirroring the layout
    // shell's own box — not from a separate cap, which would have to be kept
    // in step with every sibling on the page by hand.
    expect(html).toContain('mx-auto w-full max-w-[1280px] px-6')
    expect(html).not.toContain('max-w-[1200px]')
    // actions (save/delete) are pushed to the end of the header
    expect(html).toContain('ml-auto flex items-center gap-2.5')
    // the bar reports when it is stuck, and never gains a shadow for it
    expect(html).toContain('data-stuck="false"')
    expect(html).not.toContain('data-[stuck=true]:shadow')
  })
})
