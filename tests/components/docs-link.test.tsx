import { existsSync, readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DocsButton, DocsLink } from '../../src/app/components/DocsLink'
import { DOCS_PATHS, DOCS_URL } from '../../src/lib/docs-links'

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[-\s]+/g, '-')

describe('docs links', () => {
  it('points at the address the guide is published on', () => {
    expect(readFileSync('docs/site/zensical.toml', 'utf8')).toContain(`site_url = "${DOCS_URL}"`)
  })

  it.each(Object.entries(DOCS_PATHS))('%s is a page and heading the guide has', (_, path) => {
    const [page, anchor] = path.split('#')
    const file = `docs/site/docs${page}`.replace(/\/$/, page === '/' ? '/index.md' : '.md')
    expect(existsSync(file)).toBe(true)
    if (!anchor) return
    const headings = [...readFileSync(file, 'utf8').matchAll(/^#{2,4} (.+)$/gm)].map((m) => slug(m[1]))
    expect(headings).toContain(anchor)
  })

  it('opens the guide in a new tab, from the app bar and from a message', () => {
    const button = renderToStaticMarkup(<DocsButton />)
    expect(button).toContain(`href="${DOCS_URL}/"`)
    expect(button).toContain('aria-label="Docs, opens in a new tab"')
    const link = renderToStaticMarkup(<DocsLink topic="passthrough">How passthrough works</DocsLink>)
    expect(link).toContain(`href="${DOCS_URL}${DOCS_PATHS.passthrough}"`)
    for (const html of [button, link]) expect(html).toContain('target="_blank" rel="noreferrer"')
  })
})
