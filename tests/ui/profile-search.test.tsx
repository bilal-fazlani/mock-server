import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('../../src/app/(ui)/profiles/actions', () => ({ findProfileByIdAction: vi.fn() }))

const { ProfileSearch } = await import('../../src/app/(ui)/profiles/ProfileSearch')
const { normalizeProfileQuery, profileSearchHref } = await import('../../src/app/(ui)/profiles/search-query')

describe('ProfileSearch', () => {
  it('starts from the query in the URL and hides the / hint once it has text', () => {
    const filled = renderToStaticMarkup(<ProfileSearch query="gold" />)
    expect(filled).toContain('value="gold"')
    expect(filled).not.toContain('<kbd')
    expect(filled).toContain('aria-label="Clear search"')
    const empty = renderToStaticMarkup(<ProfileSearch query="" />)
    expect(empty).toContain('<kbd')
    expect(empty).not.toContain('Clear search')
  })
})

describe('profile search query', () => {
  it('trims, drops blanks, takes the first of repeated params and caps the length', () => {
    expect(normalizeProfileQuery('  gold  ')).toBe('gold')
    expect(normalizeProfileQuery('   ')).toBeUndefined()
    expect(normalizeProfileQuery(undefined)).toBeUndefined()
    expect(normalizeProfileQuery(['a', 'b'])).toBe('a')
    expect(normalizeProfileQuery('x'.repeat(500))).toHaveLength(200)
  })

  it('links to the home list with the query, or without one when blank', () => {
    expect(profileSearchHref(' gold tier ')).toBe('/?q=gold%20tier')
    expect(profileSearchHref('  ')).toBe('/')
  })
})
