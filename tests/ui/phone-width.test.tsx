import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Page } from '../../src/app/components/Page'
import { Table, TableBody, TableCell, TableRow } from '../../src/app/components/ui/table'
import { Search } from '../../src/app/components/ui/search'
import { Button } from '../../src/app/components/ui/button'
import { EnvironmentView } from '../../src/app/(ui)/environment/EnvironmentView'
import { LogRow } from '../../src/app/(ui)/logs/LogRow'
import type { LogEntryView } from '../../src/app/(ui)/logs/types'

const globals = readFileSync('src/app/globals.css', 'utf8')

function classOf(html: string, slot: string): string[] {
  const raw = html.match(new RegExp(`data-slot="${slot}"[^>]*class="([^"]*)"`))?.[1] ?? ''
  return raw.replaceAll('&gt;', '>').replaceAll('&amp;', '&').split(' ')
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'fonts' ? [] : sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) ? [path] : []
  })
}

describe('phone width breakpoint', () => {
  it('restacks below 720px and grows controls to 44px and 36px there', () => {
    expect(globals).toContain('@custom-variant phone (@media (max-width: 720px));')
    const phone = globals.slice(globals.indexOf('@media (max-width: 720px) {\n  body'))
    expect(phone).toMatch(/--control: 44px;\s*--control-small: 36px;/)
  })
})

describe('Page at phone width', () => {
  it('holds the page width itself, wider only when marked wide', () => {
    const narrow = classOf(renderToStaticMarkup(<Page tab="Catalog" title="Catalog" />), 'page')
    const wide = classOf(renderToStaticMarkup(<Page tab="Logs" title="Logs" wide />), 'page')

    expect(narrow).toEqual(expect.arrayContaining(['max-w-page', 'px-space-6', 'phone:px-space-2']))
    expect(narrow).not.toContain('max-w-[1920px]')
    expect(wide).toContain('max-w-[1920px]')
  })

  it('runs the card nearly edge to edge and stops the head sticking', () => {
    const html = renderToStaticMarkup(<Page tab="Catalog" title="Catalog" />)

    expect(classOf(html, 'page-card')).toEqual(expect.arrayContaining(['phone:px-space-3', 'phone:pb-space-3']))
    expect(classOf(html, 'page-head')).toContain('phone:static')
  })

  it('docks the actions of a page that saves to the bottom edge, padding the page so they cover nothing', () => {
    const docked = renderToStaticMarkup(<Page tab="Profiles" title="t" dock actions={<button>Save</button>} />)
    const listed = renderToStaticMarkup(<Page tab="Profiles" title="t" actions={<button>Create</button>} />)

    expect(docked).toContain('data-dock="true"')
    expect(classOf(docked, 'page-actions')).toEqual(
      expect.arrayContaining(['phone:fixed', 'phone:bottom-0', 'phone:bg-card', 'phone:border-edge']),
    )
    expect(classOf(docked, 'page')).toContain('phone:pb-[61px]')
    expect(listed).not.toContain('data-dock')
    expect(classOf(listed, 'page-actions')).not.toContain('phone:fixed')
    expect(classOf(listed, 'page-actions')).toEqual(expect.arrayContaining(['phone:w-full', 'phone:ml-0']))
  })

  it('wraps a secondary text action onto its own line above the dock, padding the page for the taller dock', () => {
    const html = renderToStaticMarkup(
      <Page
        tab="Profiles"
        title="t"
        dock
        actions={
          <>
            <Button>Switch passthrough to mocks</Button>
            <Button size="icon" aria-label="Delete profile" />
            <Button variant="primary">Save profile</Button>
          </>
        }
      />,
    )
    const dock = classOf(html, 'page-actions')

    expect(dock).not.toContain('phone:flex-nowrap')
    expect(dock).toContain('phone:flex-wrap')
    expect(dock).toContain('phone:[&>[data-size=default]:not([data-variant=primary])]:basis-full')
    expect(classOf(html, 'page')).toContain(
      'phone:has-[[data-dock]>[data-size=default]:not([data-variant=primary])]:pb-[113px]',
    )
    expect(html).toMatch(/data-size="default"[^>]*>Switch passthrough/)
    expect(html).toMatch(/data-size="icon"[^>]*aria-label="Delete profile"/)
  })

  it('docks on profile, new profile and global mocks only', () => {
    expect(readFileSync('src/app/(ui)/profiles/ProfilePage.tsx', 'utf8')).toMatch(/<Page\s[^>]*\bdock\b/)
    expect(readFileSync('src/app/(ui)/global-mocks/GlobalMocksForm.tsx', 'utf8')).toMatch(/<Page\s[^>]*\bdock\b/)
    for (const file of ['src/app/(ui)/page.tsx', 'src/app/(ui)/logs/LogsView.tsx', 'src/app/(ui)/catalog/CatalogView.tsx']) {
      expect(readFileSync(file, 'utf8')).not.toMatch(/<Page\s[^>]*\bdock\b/)
    }
  })
})

describe('Table restacking', () => {
  it('marks the table, its line cells, labels, far-end cells and empty cells for the phone rules', () => {
    const html = renderToStaticMarkup(
      <Table stack>
        <TableBody>
          <TableRow>
            <TableCell line>customer-123</TableCell>
            <TableCell label="Modified">today</TableCell>
            <TableCell label="Expiry" empty />
            <TableCell end>c-1</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )

    expect(html).toMatch(/<table data-slot="table" data-stack="true"/)
    expect(html).toMatch(/data-line="true"[^>]*>customer-123</)
    expect(html).toMatch(/data-label="Modified"[^>]*>today</)
    expect(html).toMatch(/data-empty="true"[^>]*data-label="Expiry"/)
    expect(html).toMatch(/data-end="true"[^>]*>c-1</)
    expect(renderToStaticMarkup(<Table />)).not.toContain('data-stack')
  })

  it('hides the head and empty cells and labels cells in the phone block', () => {
    expect(globals).toMatch(/\[data-slot='table'\]\[data-stack\] > thead \{\s*display: none;/)
    expect(globals).toMatch(/td\[data-empty\] \{\s*display: none;/)
    expect(globals).toMatch(/td\[data-label\]::before \{\s*content: attr\(data-label\);/)
  })

  it('restacks the profiles, environment, logs and recent activity tables', () => {
    for (const file of [
      'src/app/(ui)/profiles/ProfileList.tsx',
      'src/app/(ui)/environment/EnvironmentView.tsx',
      'src/app/(ui)/logs/LogsView.tsx',
      'src/app/(ui)/profiles/RecentActivity.tsx',
    ]) {
      expect(readFileSync(file, 'utf8')).toMatch(/<Table stack\b/)
    }
  })

  it('puts an environment variable name and status first, then its value labelled Value, then its description', () => {
    const html = renderToStaticMarkup(
      <EnvironmentView rows={[{ name: 'PORT', value: '3000', status: 'set', category: 'System', description: 'Admin port.' }]} />,
    )
    const row = html.match(/<tr data-slot="table-row"[^>]*>([\s\S]*?)<\/tr>/)![1]
    const cells = [...row.matchAll(/<td ([^>]*)>/g)].map((m) => m[1])

    expect(cells[0]).not.toContain('data-line')
    expect(cells[1]).toMatch(/data-line="true" data-label="Value"/)
    expect(cells[2]).not.toContain('data-line')
    expect(cells[3]).toContain('data-line="true"')
  })

  it('lays a log row on three lines: path and outcome take their own, the profile sits at the far end', () => {
    const entry: LogEntryView = {
      logId: 'lg_1',
      ts: '2026-12-18T01:22:22.695Z',
      kind: 'request',
      profileId: 'customer-123',
      system: 'hello-system',
      endpoint: 'hello_world',
      method: 'POST',
      path: '/hello/world',
      response: { status: 503, headers: {}, body: {}, truncated: false },
      outcome: 'fixture',
      trace: { scenario: 'failure' },
    } as LogEntryView
    const html = renderToStaticMarkup(<LogRow entry={entry} />)
    const cells = [...html.matchAll(/<td ([^>]*)>/g)].map((m) => m[1])

    expect(cells[0]).toContain('data-toggle')
    expect(cells.filter((c) => c.includes('data-line="true"'))).toHaveLength(2)
    expect(cells.at(-1)).toContain('data-end="true"')
    expect(cells.at(-1)).toContain('phone:overflow-visible')
  })

  it('keeps the dash before an admin entry’s tag', () => {
    const html = renderToStaticMarkup(
      <LogRow
        entry={
          {
            logId: 'lg_2',
            ts: '2026-12-18T01:22:21.118Z',
            kind: 'admin',
            profileId: 'customer-123',
            trace: { adminAction: 'profile_saved' },
          } as LogEntryView
        }
      />,
    )
    const status = [...html.matchAll(/<td ([^>]*)>([^<]*)/g)][2]

    expect(status[1]).not.toContain('data-empty')
    expect(status[2]).toBe('—')
  })
})

describe('Search at phone width', () => {
  it('hides the key hint', () => {
    const html = renderToStaticMarkup(<Search value="" onClear={() => {}} aria-label="Search" />)
    expect(html).toMatch(/<kbd [^>]*class="[^"]*\bphone:hidden\b/)
  })
})

describe('closing sweep', () => {
  const files = sourceFiles('src/app')

  it('leaves no legacy or shadcn alias variable in globals.css', () => {
    expect(globals).not.toMatch(
      /--(background|surface|border|text-(primary|secondary|muted)|accent[\w-]*|primary[\w-]*|secondary[\w-]*|success[\w-]*|warning-[\w-]+|destructive[\w-]*|info|schema-fg|radius-[sm]|radius|foreground|card-foreground|popover[\w-]*|muted[\w-]*|input|ring|color-(background|foreground|primary|border|input|ring|muted|accent|destructive|secondary|popover)[\w-]*):/,
    )
  })

  it.each(files.filter((f) => !f.endsWith('globals.css')))('%s has no colour literal, shadow, pill, blur or Geist', (file) => {
    const source = readFileSync(file, 'utf8')
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b(?![\w-])|\brgba?\(|\bhsla?\(|\boklch\(/i)
    expect(source).not.toMatch(/\bshadow-|\bbackdrop-blur|\brounded-full\b|\bgeist\b/i)
  })

  it('keeps colour literals in globals.css to the token definitions', () => {
    const literals = globals
      .split('\n')
      .filter((line) => /#[0-9a-f]{3,8}\b|\brgba?\(/i.test(line))
      .filter((line) => !/^\s*--[\w-]+: (#[0-9a-f]{6}|rgba\([\d., ]+\));$/i.test(line))
    expect(literals).toEqual([])
  })

  it('forces no table to scroll the page with a fixed minimum width', () => {
    for (const file of files.filter((f) => !f.endsWith('menu-list.ts'))) expect(readFileSync(file, 'utf8')).not.toMatch(/\bmin-w-\[\d+px\](?!\s+phone:min-w-0)/)
  })
})
