import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const navigation = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

import UiLayout from '../../src/app/(ui)/layout'
import { BUILD_INFO, gitShaShort } from '../../src/lib/build-info'

function renderLayout(pathname = '/') {
  navigation.pathname = pathname
  return renderToStaticMarkup(
    <UiLayout>
      <main />
    </UiLayout>,
  )
}

function header(html: string) {
  return html.match(/<header[^>]*>[\s\S]*<\/header>/)![0]
}

function currentLinks(html: string) {
  return [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1])
}

describe('UiLayout', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('shows the mark, the wordmark linking home and the version with its commit', () => {
    const bar = header(renderLayout())

    expect(bar).toMatch(/<a [^>]*href="\/"[^>]*><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span[^>]*>mock-server\/<\/span><\/a>/)
    expect(bar).toContain(`title="git ${gitShaShort}">v${BUILD_INFO.version}</span>`)
  })

  it('lists every page in the main nav, then the theme button', () => {
    const bar = header(renderLayout())
    const nav = bar.match(/<nav aria-label="Main"[\s\S]*<\/nav>/)![0]

    expect([...nav.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]])).toEqual([
      ['/', 'Profiles'],
      ['/global-mocks', 'Global mocks'],
      ['/catalog', 'Catalog'],
      ['/logs', 'Logs'],
      ['/environment', 'Environment'],
    ])
    expect(bar.indexOf('aria-label="Toggle theme"')).toBeGreaterThan(bar.indexOf('</nav>'))
  })

  it.each([
    ['/', 'Profiles'],
    ['/profiles/new', 'Profiles'],
    ['/profiles/customer-123', 'Profiles'],
    ['/global-mocks', 'Global mocks'],
    ['/catalog', 'Catalog'],
    ['/catalog/hello-system/hello_world', 'Catalog'],
    ['/logs', 'Logs'],
    ['/environment', 'Environment'],
  ])('marks the one current page on %s', (pathname, label) => {
    expect(currentLinks(renderLayout(pathname))).toEqual([label])
  })

  it('marks no page current on a route outside the nav', () => {
    expect(currentLinks(renderLayout('/profilesx'))).toEqual([])
  })

  it('shows MOCK_ENVIRONMENT_NAME as the one tab on the bar', () => {
    vi.stubEnv('MOCK_ENVIRONMENT_NAME', 'staging <eu>')

    const bar = header(renderLayout())

    expect(bar).toMatch(/<span data-slot="tab"[^>]*title="Environment name \(MOCK_ENVIRONMENT_NAME\)"[^>]*>staging &lt;eu&gt;<\/span>/)
    expect(bar.match(/data-slot="tab"/g)).toHaveLength(1)
  })

  it('shows no tab when MOCK_ENVIRONMENT_NAME is unset or blank', () => {
    vi.stubEnv('MOCK_ENVIRONMENT_NAME', '  ')

    const bar = header(renderLayout())

    expect(bar).not.toContain('MOCK_ENVIRONMENT_NAME')
    expect(bar).not.toContain('data-slot="tab"')
  })

  it('does not stick the bar to the window; the page head sticks instead', () => {
    expect(header(renderLayout())).not.toMatch(/\b(sticky|fixed)\b/)
  })

  it('lets only a page marked wide grow past the page width', () => {
    const html = renderToStaticMarkup(<UiLayout>{null}</UiLayout>)
    expect(html).toMatch(/class="[^"]*\bmax-w-page\b[^"]*has-\[&gt;\[data-wide-page\]\]:max-w-\[1920px\]/)
  })
})

describe('shell files', () => {
  const files = [
    'src/app/(ui)/layout.tsx',
    'src/app/components/AppBar.tsx',
    'src/app/components/AppBarNav.tsx',
    'src/app/components/Mark.tsx',
    'src/app/components/Page.tsx',
    'src/app/components/ThemeToggle.tsx',
    'src/app/(ui)/profiles/ProfilePage.tsx',
    'src/app/(ui)/profiles/[profileId]/page.tsx',
    'src/app/(ui)/profiles/new/page.tsx',
    'src/app/(ui)/profiles/BulkProfileMode.tsx',
    'src/app/(ui)/catalog/EndpointView.tsx',
  ]

  it.each(files)('%s uses tokens only', (file) => {
    const source = readFileSync(file, 'utf8')
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i)
    expect(source).not.toMatch(/\bshadow-|\bbackdrop-blur|\brounded-full\b/)
    expect(source).not.toMatch(/var\(--(surface|accent|success|warning-|destructive|border|background|text-|info|radius-[sm]\b)/)
    expect(source).not.toMatch(/\b(text|bg|border)-(foreground|muted-foreground|background|border|primary|secondary|muted|accent|destructive)\b/)
  })
})
