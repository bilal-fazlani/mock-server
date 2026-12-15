import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ProfileList } from '../../src/app/ui/profiles/ProfileList'
import type { ProfileRow } from '../../src/app/ui/profiles/list-rows'

function row(profileId: string, modifiedAtMs = 1000): ProfileRow {
  return {
    profileId,
    displayName: null,
    modified: '2026-01-01 10:00 UTC',
    modifiedAtMs,
    expiry: null,
    needsUpdate: false,
  }
}

describe('ProfileList', () => {
  it('arms the infinite-scroll sentinel while more profiles remain', () => {
    const html = renderToStaticMarkup(
      <ProfileList initialRows={[row('c1')]} initialNext={{ modifiedAtMs: 1000, profileId: 'c1' }} />,
    )
    expect(html).toContain('href="/ui/profiles/c1"')
    expect(html).toContain('data-profiles-sentinel')
  })

  it('renders no sentinel once every profile is loaded', () => {
    const html = renderToStaticMarkup(<ProfileList initialRows={[row('c1')]} initialNext={null} />)
    expect(html).not.toContain('data-profiles-sentinel')
    expect(html).not.toContain('All 1 profiles shown')
  })

  it('marks the rows a bulk save just wrote', () => {
    const html = renderToStaticMarkup(
      <ProfileList initialRows={[row('new', 2000), row('old', 1000)]} initialNext={null} justSavedAt={2000} />,
    )
    expect(html.match(/>Saved</g)).toHaveLength(1)
    expect(html.indexOf('>Saved<')).toBeLessThan(html.indexOf('href="/ui/profiles/old"'))
  })
})
