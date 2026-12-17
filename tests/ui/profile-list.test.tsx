import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProfileFlash } from '../../src/lib/profiles/flash'
import { ProfileFlashBanner, ProfileFlashProvider } from '../../src/app/ui/profiles/ProfileFlash'
import { ProfileList } from '../../src/app/ui/profiles/ProfileList'
import type { ProfileRow } from '../../src/app/ui/profiles/list-rows'

function row(profileId: string, modifiedAtMs = 1000, createdAtMs = 500): ProfileRow {
  return {
    profileId,
    displayName: null,
    modified: '2026-01-01 10:00 UTC',
    modifiedAtMs,
    createdAtMs,
    expiry: null,
    lastUsed: null,
    lastUsedAt: null,
    needsUpdate: false,
  }
}

function render(rows: ProfileRow[], flash: ProfileFlash | null = null): string {
  return renderToStaticMarkup(
    <ProfileFlashProvider flash={flash}>
      <ProfileFlashBanner />
      <ProfileList initialRows={rows} initialNext={null} />
    </ProfileFlashProvider>,
  )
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
    const html = render([row('c1')])
    expect(html).not.toContain('data-profiles-sentinel')
    expect(html).not.toContain('All 1 profiles shown')
  })

  it('marks a profile the save created as New and one it overwrote as Updated', () => {
    const html = render([row('made', 2000, 2000), row('edited', 2000, 100), row('untouched')], {
      kind: 'bulk',
      at: 2000,
      created: 1,
      overwritten: 1,
      skipped: [],
      skippedCount: 0,
    })
    expect(html.match(/>New</g)).toHaveLength(1)
    expect(html.match(/>Updated</g)).toHaveLength(1)
    const made = html.indexOf('href="/ui/profiles/made"')
    const edited = html.indexOf('href="/ui/profiles/edited"')
    const untouched = html.indexOf('href="/ui/profiles/untouched"')
    expect(html.indexOf('>New<')).toBeGreaterThan(made)
    expect(html.indexOf('>New<')).toBeLessThan(edited)
    expect(html.indexOf('>Updated<')).toBeGreaterThan(edited)
    expect(html.indexOf('>Updated<')).toBeLessThan(untouched)
    expect(html).toContain('animate-[save-marker-fade_6s_ease-in_forwards]')
  })

  it('shows the flash message as a banner', () => {
    const html = render([row('c1')], { kind: 'saved', at: 1000, profileId: 'c1', created: false })
    expect(html).toContain('role="status"')
    expect(html).toContain('Saved c1.')
    expect(html).toContain('>Updated<')
  })

  it('marks no rows after a delete', () => {
    const html = render([row('c1')], { kind: 'deleted', at: 1000, profileId: 'gone' })
    expect(html).toContain('Deleted gone.')
    expect(html).not.toMatch(/>(New|Updated)</)
  })

  it('shows when a request last used each profile, with the exact time on hover', () => {
    const html = render([
      { ...row('used'), lastUsed: '5m ago', lastUsedAt: '2026-01-01 09:55 UTC' },
      row('idle'),
    ])
    expect(html).toContain('>Last used<')
    expect(html).toContain('title="2026-01-01 09:55 UTC">5m ago<')
    expect(html).toContain('title="Not used by a mocked request yet">—<')
  })
})
