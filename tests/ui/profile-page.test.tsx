import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProfilePage } from '../../src/app/(ui)/profiles/ProfilePage'

function head(html: string) {
  return html.match(/<div data-slot="page-head"[\s\S]*?<\/h1>[\s\S]*?<\/div><\/div>/)![0]
}

describe('ProfilePage', () => {
  it('files the page under Profiles, titles it and links back to all profiles', () => {
    const html = renderToStaticMarkup(
      <ProfilePage title="default" profileId="c1" meta="Created today" formId="profile-form">
        <p>form</p>
      </ProfilePage>,
    )

    expect(html).toMatch(/<span data-slot="tab"[^>]*>Profiles<\/span>/)
    expect(html).toMatch(/<h1[^>]*>default<\/h1>/)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*><svg[\s\S]*?<\/svg>All profiles<\/a>/)
    expect(html).toContain('Created today')
    expect(html.indexOf('Created today')).toBeGreaterThan(html.indexOf('</h1>'))
    expect(html.indexOf('<p>form</p>')).toBeGreaterThan(html.indexOf('Created today'))
  })

  it('puts delete before save, the primary action last', () => {
    const actions = head(
      renderToStaticMarkup(<ProfilePage title="default" profileId="c1" formId="profile-form" />),
    )

    const del = actions.indexOf('aria-label="Delete profile"')
    const save = actions.indexOf('Save profile')
    expect(del).toBeGreaterThan(-1)
    expect(save).toBeGreaterThan(del)
    expect(actions).toContain('form="profile-form"')
    expect(actions).toContain('title="Delete profile"')
    // The icon only opens the confirmation; the delete form lives in the dialog.
    expect(actions).toContain('type="button" aria-label="Delete profile"')
    expect(actions).not.toContain('name="profileId"')
  })

  it('omits the delete icon for new profiles', () => {
    const html = renderToStaticMarkup(<ProfilePage title="New mock profile" formId="profile-form" />)

    expect(html).toMatch(/<h1[^>]*>New mock profile<\/h1>/)
    expect(html).toContain('Save profile')
    expect(html).not.toContain('aria-label="Delete profile"')
  })
})
