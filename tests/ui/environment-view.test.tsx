import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EnvironmentView } from '../../src/app/(ui)/environment/EnvironmentView'
import type { Catalog } from '../../src/lib/catalog/types'
import { buildEnvironmentRows, type EnvironmentRow } from '../../src/lib/environment'

const rows: EnvironmentRow[] = [
  {
    name: 'MONGODB_CONNECTION_STRING',
    value: 'Hidden',
    status: 'set',
    category: 'System',
    description: 'Mongo connection URI.',
    valueHidden: true,
  },
  {
    name: 'MONGODB_DB',
    value: 'mockDB',
    status: 'set',
    category: 'System',
    description: 'Mongo database name.',
  },
  {
    name: 'MOCK_CONSOLE_LOG_LEVEL',
    value: 'info',
    status: 'default',
    category: 'System',
    description: 'Console log level.',
    possibleValues: ['info', 'warn', 'error'],
  },
  {
    name: 'UNMOCKED_USERS',
    value: 'ERROR',
    status: 'default',
    category: 'Routing',
    description: 'Unknown profile fallback.',
    possibleValues: ['ERROR', 'DEFAULT_MOCK', 'REAL'],
  },
  {
    name: 'HELLO_SYSTEM_URL',
    value: 'http://hello.test',
    status: 'set',
    category: 'Upstream',
    description: 'Base URL for Hello System passthrough.',
  },
]

describe('EnvironmentView', () => {
  it('renders environment variable names, values, and descriptions', () => {
    const html = renderToStaticMarkup(<EnvironmentView rows={rows} />)

    expect(html).toContain('Environment')
    expect(html).toContain('System')
    expect(html).toContain('Routing')
    expect(html).toContain('MONGODB_CONNECTION_STRING')
    expect(html).toContain('Hidden')
    expect(html).toContain('Mongo connection URI.')
    expect(html).toContain('MONGODB_DB')
    expect(html).toContain('mockDB')
    expect(html).toContain('MOCK_CONSOLE_LOG_LEVEL')
    expect(html).toContain('warn')
    expect(html).toContain('UNMOCKED_USERS')
    expect(html).toContain('ERROR')
    expect(html).toContain('DEFAULT_MOCK')
    expect(html).toContain('REAL')
    expect(html).toContain('HELLO_SYSTEM_URL')
    expect(html).toContain('http://hello.test')
    expect(html).toContain('Base URL for Hello System passthrough.')
  })

  it('files the variables under one divider per category with its count, on one page card', () => {
    const html = renderToStaticMarkup(<EnvironmentView rows={rows} />)

    expect(html).not.toContain('>Category</th>')
    expect(html.match(/data-slot="page-card"/g)).toHaveLength(1)
    expect(html).toContain('5 variables · read only')
    const dividers = [...html.matchAll(/data-slot="divider"[^>]*>(.*?)<\/div>/g)].map((m) => m[1].replace(/<[^>]+>/g, ' '))
    expect(dividers.map((d) => d.trim().split(/\s+/).join(' '))).toEqual([
      'Build',
      'System 3 variables',
      'Routing 1 variable',
      'Upstream 1 variable',
    ])
  })

  it('shows the build as key-value rows before the variables', () => {
    const html = renderToStaticMarkup(<EnvironmentView rows={rows} />)

    expect(html).toContain('data-slot="key-value"')
    expect(html).toMatch(/<dt[^>]*>Version<\/dt>/)
    expect(html).toMatch(/<dt[^>]*>Commit<\/dt>/)
    expect(html.indexOf('data-slot="key-value"')).toBeLessThan(html.indexOf('MONGODB_CONNECTION_STRING'))
  })

  it('marks the status with a lower-case tag, alerting unset and invalid with the icon', () => {
    const html = renderToStaticMarkup(
      <EnvironmentView
        rows={(['set', 'default', 'unset', 'invalid'] as const).map((status) => ({
          name: `VAR_${status.toUpperCase()}`,
          value: status === 'set' ? 'x' : status === 'default' ? '(default: 1)' : '(not set)',
          status,
          category: 'System',
          description: 'A variable.',
        }))}
      />,
    )

    const tags = [...html.matchAll(/<span data-slot="tag" data-tone="(\w+)"[^>]*>(.*?)<\/span>/g)].map((m) => ({
      tone: m[1],
      icon: m[2].includes('<svg'),
      word: m[2].replace(/<svg.*?<\/svg>/, ''),
    }))
    expect(tags).toEqual([
      { tone: 'ok', icon: false, word: 'set' },
      { tone: 'neutral', icon: false, word: 'default' },
      { tone: 'alert', icon: true, word: 'unset' },
      { tone: 'alert', icon: true, word: 'invalid' },
    ])
  })

  it('mutes a value that is not the real value and keeps a real one in ink', () => {
    const html = renderToStaticMarkup(
      <EnvironmentView
        rows={[
          ...rows,
          { name: 'PORT', value: '(default: 3000)', status: 'default', category: 'System', description: 'Port.' },
          { name: 'PAY_URL', value: '(not set)', status: 'unset', category: 'Upstream', description: 'Pay.' },
          {
            name: 'PAY_KEY',
            value: '(not set)',
            status: 'invalid',
            category: 'Upstream',
            description: 'Key.',
            problem: 'missing',
          },
        ]}
      />,
    )

    const valueCell = (text: string) => html.match(new RegExp(`<td[^>]*>${text.replace(/[()]/g, '\\$&')}</td>`))?.[0] ?? ''
    expect(valueCell('Hidden')).toContain('text-ink-muted')
    expect(valueCell('(default: 3000)')).toContain('text-ink-muted')
    expect(valueCell('(not set)')).toContain('text-ink-muted')
    expect(valueCell('mockDB')).not.toContain('text-ink-muted')
    expect(valueCell('http://hello.test')).not.toContain('text-ink-muted')
  })

  it('renders allowed values inside the description column for enum variables', () => {
    const html = renderToStaticMarkup(<EnvironmentView rows={rows} />)

    expect(html).toContain('>Description</th>')
    expect(html).not.toContain('>Allowed values</th>')
    expect(html).not.toContain('>Purpose</th>')
    expect(html).toContain('>Allowed values</span>')
    expect(html).toMatch(/<code[^>]*>warn<\/code>/)
    expect(html).not.toContain('Not enum')
  })

  it('does not render the MongoDB connection string value', () => {
    const html = renderToStaticMarkup(<EnvironmentView rows={rows} />)

    expect(html).not.toContain('mongodb://')
  })

  it('renders an invalid tag and the problem as one alert line for an unusable client certificate row', () => {
    const html = renderToStaticMarkup(
      <EnvironmentView
        rows={[
          {
            name: 'HELLO_CLIENT_CERT',
            value: 'Hidden',
            status: 'invalid',
            category: 'Upstream',
            description: 'PEM client certificate presented on Hello passthrough.',
            valueHidden: true,
            problem: 'environment variable HELLO_CLIENT_CERT does not hold a PEM certificate',
          },
        ]}
      />,
    )

    expect(html).toMatch(/data-tone="alert"[^>]*><svg[^>]*>.*?<\/svg>invalid</)
    expect(html).toMatch(
      /data-slot="inline-alert".*?<svg.*?<span[^>]*>environment variable HELLO_CLIENT_CERT does not hold a PEM certificate<\/span>/,
    )
    expect(html).not.toContain('text-destructive')
  })

  it('renders a row for every variable the server reads', () => {
    const catalog: Catalog = {
      systems: [
        {
          displayName: 'Billing',
          slug: 'billing',
          baseUrlEnv: 'BILLING_URL',
          port: 4004,
          clientCertEnv: 'BILLING_CLIENT_CERT',
          clientKeyEnv: 'BILLING_CLIENT_KEY',
          endpoints: [],
        },
      ],
    }
    const all = buildEnvironmentRows(catalog, { BILLING_CLIENT_CERT: 'nope', NODE_ENV: 'test' })
    const html = renderToStaticMarkup(<EnvironmentView rows={all} />)

    for (const row of all) expect(html).toContain(`>${row.name}</td>`)
    expect(html.match(/data-slot="table-row"/g)).toHaveLength(all.length)
  })
})
