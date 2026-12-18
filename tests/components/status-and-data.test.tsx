import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Tag } from '../../src/app/components/ui/tag'
import { Stamp } from '../../src/app/components/ui/stamp'
import { Tab } from '../../src/app/components/ui/tab'
import { InlineAlert, Note } from '../../src/app/components/ui/note'
import { Divider } from '../../src/app/components/ui/divider'
import {
  Table,
  TableBody,
  TableCell,
  TableDivider,
  TableEnd,
  TableHead,
  TableHeader,
  TableRow,
} from '../../src/app/components/ui/table'
import { KeyValue, KeyValueRow } from '../../src/app/components/ui/key-value'
import { EmptyState } from '../../src/app/components/ui/empty-state'
import { Card, CardBody, CardHole, CardTitle } from '../../src/app/components/ui/card'
import { Pair } from '../../src/app/components/ui/pair'
import { Alert } from '../../src/app/components/Alert'
import { SchemaBadge } from '../../src/app/components/SchemaBadge'

const html = (node: React.ReactElement) => renderToStaticMarkup(node).replace(/ class="[^"]*"/g, '')

describe('Tag', () => {
  it('is neutral by default and names its tone', () => {
    expect(html(<Tag>GET</Tag>)).toContain('data-tone="neutral">GET</span>')
    expect(html(<Tag tone="info">updated</Tag>)).toContain('data-tone="info"')
  })

  it('leads a problem with the alert icon, hidden from assistive tech', () => {
    const problem = html(<Tag tone="alert" problem>no match</Tag>)
    expect(problem).toContain('<svg')
    expect(problem).toContain('aria-hidden="true"')
    expect(problem).toContain('no match')
    expect(html(<Tag tone="alert">402</Tag>)).not.toContain('<svg')
  })

  it('SchemaBadge is the info tag "schema verified" with an icon', () => {
    const badge = html(<SchemaBadge />)
    expect(badge).toContain('data-tone="info"')
    expect(badge).toContain('<svg')
    expect(badge).toContain('schema verified')
  })
})

describe('Stamp and Tab', () => {
  it('stamp carries its word and colour', () => {
    expect(html(<Stamp>live</Stamp>)).toContain('data-color="red">live</span>')
    expect(html(<Stamp color="blue">default</Stamp>)).toContain('data-color="blue">default</span>')
  })

  it('tab carries its word and tone', () => {
    expect(html(<Tab>Profiles</Tab>)).toContain('data-tone="manila">Profiles</span>')
    expect(html(<Tab tone="warn">warning</Tab>)).toContain('data-tone="warn">warning</span>')
  })
})

describe('Note', () => {
  it('heads the card with the kind as its tab word', () => {
    const note = html(<Note kind="saved" role="status">Saved customer-123.</Note>)
    expect(note).toContain('role="status"')
    expect(note).toContain('data-tone="tip">saved</span>')
    expect(note).toContain('Saved customer-123.')
  })

  it('renders an optional title and action', () => {
    const note = html(
      <Note kind="warning" title="Base URL not set" action={<button type="button">Skip them</button>}>
        Requests fail.
      </Note>,
    )
    expect(note).toContain('>Base URL not set</strong>')
    expect(note).toContain('data-slot="note-actions"><button type="button">Skip them</button>')
    expect(html(<Note kind="info">x</Note>)).not.toContain('note-actions')
  })

  it('the inline alert is the alert icon and a sentence, no tab', () => {
    const alert = html(<InlineAlert>Not set.</InlineAlert>)
    expect(alert).toContain('<svg')
    expect(alert).toContain('Not set.')
    expect(alert).not.toContain('data-slot="tab"')
  })

  it('Alert keeps its role and reads as a warning note', () => {
    const alert = html(<Alert>Something is stale</Alert>)
    expect(alert).toContain('role="alert"')
    expect(alert).toContain('>warning</span>')
    expect(alert).toContain('Something is stale')
  })
})

describe('Divider and Table', () => {
  it('divider files under a tab with optional meta', () => {
    const divider = html(<Divider name="Hello System" meta="4 endpoints" />)
    expect(divider).toContain('>Hello System</span>')
    expect(divider).toContain('>4 endpoints</span>')
    expect(html(<Divider name="x" />)).not.toContain('ml-auto')
  })

  it('table renders headers, an em-dash empty cell, a divider row and the end line', () => {
    const table = html(
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Profile ID</TableHead>
              <TableHead>Last used</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableDivider name="2026-12-18" colSpan={2} />
            <TableRow link>
              <TableCell>
                <a href="#a">a</a>
              </TableCell>
              <TableCell mono empty />
            </TableRow>
          </TableBody>
        </Table>
        <TableEnd>All 1 profiles shown.</TableEnd>
      </>,
    )
    expect(table).toContain('>Profile ID</th>')
    expect(table).toContain('data-empty="true"')
    expect(table).toContain('>—</td>')
    expect(table).toContain('colSpan="2"')
    expect(table).toContain('>2026-12-18</span>')
    expect(table).toContain('All 1 profiles shown.</p>')
  })
})

describe('KeyValue, EmptyState, Card and Pair', () => {
  it('key-value is one dt and dd per fact', () => {
    const kv = html(
      <KeyValue>
        <KeyValueRow label="System">Hello System</KeyValueRow>
        <KeyValueRow label="Selector" mono>$.customerId</KeyValueRow>
      </KeyValue>,
    )
    expect(kv.match(/<dt>/g)).toHaveLength(2)
    expect(kv).toContain('>System</dt>')
    expect(kv).toContain('$.customerId</dd>')
  })

  it('empty state has a title, a sentence and an optional action', () => {
    const empty = html(
      <EmptyState title="No profiles filed yet" action={<button type="button">Create new profile</button>}>
        A profile pins scenarios for one caller.
      </EmptyState>,
    )
    expect(empty).toContain('>No profiles filed yet</p>')
    expect(empty).toContain('A profile pins scenarios for one caller.</p>')
    expect(empty).toContain('Create new profile</button>')
    expect(html(<EmptyState title="Nothing matches" />)).not.toContain('<button')
  })

  it('card files under an optional tab, with title, body and hole', () => {
    const card = html(
      <Card tab="profile">
        <CardTitle>customer-123</CardTitle>
        <CardBody>Body</CardBody>
        <CardHole />
      </Card>,
    )
    expect(card).toContain('data-slot="tabbed"')
    expect(card).toContain('>profile</span>')
    expect(card).toContain('>customer-123</h3>')
    expect(card).toContain('data-slot="card-hole" aria-hidden="true"')
    expect(html(<Card>plain</Card>)).not.toContain('tabbed')
  })

  it('pair shows the place, then the name; a path is one segment', () => {
    const pair = html(<Pair place="query">limit</Pair>)
    expect(pair.indexOf('query')).toBeLessThan(pair.indexOf('limit'))
    expect(html(<Pair>$.amount</Pair>).match(/<span/g)).toHaveLength(2)
  })
})
