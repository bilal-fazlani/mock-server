import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Page } from '../../src/app/components/Page'

describe('Page', () => {
  it('is one card under its tab, head first, then meta, then content', () => {
    const html = renderToStaticMarkup(
      <Page tab="Profiles" title="Frozen account" count="3 profiles" meta="Created today" actions={<button>Save</button>}>
        <p>content</p>
      </Page>,
    )

    expect(html).toMatch(/^<main data-slot="page"[^>]*><span data-slot="tab"[^>]*data-tone="manila"[^>]*>Profiles<\/span><div data-slot="page-card"/)
    expect(html).toMatch(/<h1[^>]*>Frozen account<span[^>]*>3 profiles<\/span><\/h1>/)
    const order = ['data-slot="page-head"', '<h1', '<button>Save</button>', 'Created today', '<p>content</p>'].map((s) =>
      html.indexOf(s),
    )
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(order[0]).toBeGreaterThan(-1)
  })

  it('sticks the head to the top of the window, solid and unshadowed', () => {
    const html = renderToStaticMarkup(<Page tab="Catalog" title="t" />)
    const headClass = html.match(/data-slot="page-head" class="([^"]*)"/)![1].split(' ')

    expect(headClass).toEqual(expect.arrayContaining(['sticky', 'top-0', 'bg-card', 'border-red']))
    expect(headClass.join(' ')).not.toMatch(/shadow|blur|\/\d+/)
  })

  it('leaves out the back button, actions and meta when not given', () => {
    const html = renderToStaticMarkup(<Page tab="Catalog" title="t" />)

    expect(html).not.toContain('<a ')
    expect(html).not.toContain('<p')
    expect(html).not.toContain('ml-auto')
  })

  it('offers a back button before the title', () => {
    const html = renderToStaticMarkup(<Page tab="Hello System" title="/hello" back={{ href: '/catalog', label: 'Catalog' }} />)

    expect(html).toMatch(/<a [^>]*href="\/catalog"[^>]*><svg[\s\S]*?<\/svg>Catalog<\/a><h1/)
  })

  it('marks only a wide page as wide', () => {
    expect(renderToStaticMarkup(<Page tab="Logs" title="Logs" wide />)).toContain('data-wide-page="true"')
    expect(renderToStaticMarkup(<Page tab="Catalog" title="Catalog" />)).not.toContain('data-wide-page')
  })
})
