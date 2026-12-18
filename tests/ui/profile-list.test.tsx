import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProfileFlash } from '../../src/lib/profiles/flash'
import { ProfileFlashBanner, ProfileFlashProvider } from '../../src/app/(ui)/profiles/ProfileFlash'
import { ProfileList, deletedRowIndex } from '../../src/app/(ui)/profiles/ProfileList'
import type { ProfileRow } from '../../src/app/(ui)/profiles/list-rows'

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

describe('deletedRowIndex', () => {
  const rows = [row('newest', 3000), row('middle', 2000), row('oldest', 1000)]

  it('finds where the row was filed, newest modified first', () => {
    expect(deletedRowIndex(rows, { profileId: 'x', modifiedAt: 4000 }, false)).toBe(0)
    expect(deletedRowIndex(rows, { profileId: 'x', modifiedAt: 1500 }, false)).toBe(2)
    expect(deletedRowIndex(rows, { profileId: 'x', modifiedAt: 500 }, false)).toBe(3)
  })

  it('gives up when the row is past the loaded page or its place is unknown', () => {
    expect(deletedRowIndex(rows, { profileId: 'x', modifiedAt: 500 }, true)).toBeNull()
    expect(deletedRowIndex(rows, { profileId: 'x' }, false)).toBeNull()
  })
})

describe('ProfileList', () => {
  it('arms the infinite-scroll sentinel while more profiles remain', () => {
    const html = renderToStaticMarkup(
      <ProfileList initialRows={[row('c1')]} initialNext={{ modifiedAtMs: 1000, profileId: 'c1' }} />,
    )
    expect(html).toContain('href="/profiles/c1"')
    expect(html).toContain('data-profiles-sentinel')
  })

  it('renders no sentinel once every profile is loaded', () => {
    const html = render([row('c1')])
    expect(html).not.toContain('data-profiles-sentinel')
    expect(html).toContain('1 profile shown.')
  })

  it('renders no trace of a deleted row on the server', () => {
    const html = render([row('c1')], { kind: 'deleted', at: 1000, profileId: 'gone', modifiedAt: 900 })
    expect(html).not.toContain('data-deleted')
  })

  it('says where the list ends', () => {
    expect(render([row('a'), row('b')])).toContain('All 2 profiles shown.')
  })

  it('marks a profile the save created as new and one it overwrote as updated', () => {
    const html = render([row('made', 2000, 2000), row('edited', 2000, 100), row('untouched')], {
      kind: 'bulk',
      at: 2000,
      created: 1,
      overwritten: 1,
      skipped: [],
      skippedCount: 0,
    })
    expect(html.match(/data-tone="ok"[^>]*>new</g)).toHaveLength(1)
    expect(html.match(/data-tone="info"[^>]*>updated</g)).toHaveLength(1)
    const made = html.indexOf('href="/profiles/made"')
    const edited = html.indexOf('href="/profiles/edited"')
    const untouched = html.indexOf('href="/profiles/untouched"')
    expect(html.indexOf('>new<')).toBeGreaterThan(made)
    expect(html.indexOf('>new<')).toBeLessThan(edited)
    expect(html.indexOf('>updated<')).toBeGreaterThan(edited)
    expect(html.indexOf('>updated<')).toBeLessThan(untouched)
  })

  it('confirms a save in a dismissible saved note', () => {
    const html = render([row('c1')], { kind: 'saved', at: 1000, profileId: 'c1', created: false })
    expect(html).toMatch(/data-slot="note" data-kind="saved"[^>]*role="status"/)
    expect(html).toMatch(/Saved <code[^>]*>c1<\/code>\./)
    expect(html).toContain('aria-label="Dismiss"')
    expect(html).toContain('>updated<')
  })

  it('confirms a bulk save in words', () => {
    const html = render([row('c1')], {
      kind: 'bulk',
      at: 1,
      created: 2,
      overwritten: 0,
      skipped: [],
      skippedCount: 0,
    })
    expect(html).toContain('Created 2 profiles.')
  })

  it('marks no rows after a delete, and confirms it in a plain note', () => {
    const html = render([row('c1')], { kind: 'deleted', at: 1000, profileId: 'gone' })
    expect(html).toMatch(/data-kind="note"[^>]*role="status"/)
    expect(html).toMatch(/Deleted <code[^>]*>gone<\/code>\./)
    expect(html).not.toMatch(/>(new|updated)</)
  })

  it('tags a profile with stale selections, with the reason in its title', () => {
    const html = render([{ ...row('old'), needsUpdate: true }])
    expect(html).toMatch(
      /data-tone="alert"[^>]*title="Needs updating: has stale scenario selections"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>stale</,
    )
  })

  it('shows an em dash for an empty display name and expiry', () => {
    const html = render([row('c1')])
    expect(html.match(/data-empty="true"[^>]*>—</g)?.length).toBeGreaterThanOrEqual(3)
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
