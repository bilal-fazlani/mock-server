import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Catalog } from '../../src/lib/catalog/types'
import { parseBindAddress, parseUnmatchedEndpoints, parseUnmockedUsers } from '../../src/lib/config'
import { buildEnvironmentRows } from '../../src/lib/environment'

const catalog: Catalog = {
  systems: [
    {
      displayName: 'Hello System',
      slug: 'hello-system',
      baseUrlEnv: 'HELLO_SYSTEM_URL',
      port: 4001,
      endpoints: [],
    },
    {
      displayName: 'Orders',
      slug: 'orders',
      baseUrlEnv: 'ORDERS_URL',
      port: 4002,
      endpoints: [],
    },
    {
      displayName: 'Orders Duplicate',
      slug: 'orders-duplicate',
      baseUrlEnv: 'ORDERS_URL',
      port: 4003,
      endpoints: [],
    },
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

const MTLS = path.join(__dirname, '../testdata/mtls')
const CERT_PEM = fs.readFileSync(path.join(MTLS, 'client.crt'), 'utf8')
const KEY_PEM = fs.readFileSync(path.join(MTLS, 'client.key'), 'utf8')
const OTHER_KEY_PEM = fs.readFileSync(path.join(MTLS, 'server.key'), 'utf8')

describe('buildEnvironmentRows', () => {
  it('renders app env vars and catalog upstream env vars without leaking the Mongo connection string value', () => {
    const rows = buildEnvironmentRows(catalog, {
      MONGODB_CONNECTION_STRING: 'mongodb://user:pass@localhost:27017',
      MONGODB_DB: 'mockDB',
      PASSTHROUGH_AS_DEFAULT: 'true',
      UNMOCKED_USERS: 'REAL',
      UNMATCHED_ENDPOINTS: 'REAL',
      MOCK_CONSOLE_LOG_LEVEL: 'warn',
      MOCK_LOG_FORMAT: 'json',
      PASSTHROUGH_TIMEOUT_MS: '1000',
      NODE_ENV: 'test',
      HELLO_SYSTEM_URL: 'http://hello.test',
      ORDERS_URL: 'http://orders.test',
      BILLING_CLIENT_CERT: CERT_PEM,
      BILLING_CLIENT_KEY: KEY_PEM,
    })

    expect(rows.map((row) => row.name)).toEqual([
      'CATALOG_PATH',
      'PORT',
      'BIND_ADDRESS',
      'MOCK_ENVIRONMENT_NAME',
      'MONGODB_CONNECTION_STRING',
      'MONGODB_DB',
      'PASSTHROUGH_AS_DEFAULT',
      'UNMOCKED_USERS',
      'UNMATCHED_ENDPOINTS',
      'MOCK_CONSOLE_LOG_LEVEL',
      'MOCK_LOG_FORMAT',
      'PASSTHROUGH_TIMEOUT_MS',
      'RESOLVER_HISTORY_LIMIT',
      'RESOLVER_HISTORY_TTL_DURATION',
      'PROFILE_KEY_TTL_DURATION',
      'PROFILE_API_TTL_DURATION',
      'REQUEST_LOG_TTL_DURATION',
      'REQUEST_LOG_REDACT_FIELDS',
      'HELLO_SYSTEM_URL',
      'ORDERS_URL',
      'BILLING_URL',
      'BILLING_CLIENT_CERT',
      'BILLING_CLIENT_KEY',
    ])
    expect(rows.find((row) => row.name === 'MONGODB_CONNECTION_STRING')).toMatchObject({
      category: 'System',
      status: 'set',
      value: 'Hidden',
    })
    expect(rows.find((row) => row.name === 'MONGODB_CONNECTION_STRING')?.value).not.toContain(
      'mongodb://user:pass@localhost:27017',
    )
    expect(rows.find((row) => row.name === 'NODE_ENV')).toBeUndefined()
    expect(rows.find((row) => row.name === 'ORDERS_URL')?.value).toBe('http://orders.test')
  })

  it('shows client certificate and key rows as set or unset without their values', () => {
    const set = buildEnvironmentRows(catalog, { BILLING_CLIENT_CERT: CERT_PEM, BILLING_CLIENT_KEY: KEY_PEM })
    for (const name of ['BILLING_CLIENT_CERT', 'BILLING_CLIENT_KEY']) {
      const row = set.find((r) => r.name === name)
      expect(row).toMatchObject({ category: 'Upstream', status: 'set', value: 'Hidden', valueHidden: true })
    }
    expect(JSON.stringify(set)).not.toContain('MII')

    const unset = buildEnvironmentRows(catalog, {})
    expect(unset.find((r) => r.name === 'BILLING_CLIENT_KEY')).toMatchObject({
      status: 'unset',
      value: '(not set)',
      description: 'PEM private key for the Billing client certificate.',
    })
    expect(unset.find((r) => r.name === 'BILLING_CLIENT_CERT')?.description).toBe(
      'PEM client certificate presented on Billing passthrough.',
    )
  })

  it('marks both client certificate rows invalid with the problem, never the PEM', () => {
    const rows = buildEnvironmentRows(catalog, {
      BILLING_CLIENT_CERT: CERT_PEM,
      BILLING_CLIENT_KEY: OTHER_KEY_PEM,
    })
    for (const name of ['BILLING_CLIENT_CERT', 'BILLING_CLIENT_KEY']) {
      expect(rows.find((r) => r.name === name)).toMatchObject({
        status: 'invalid',
        value: 'Hidden',
        problem:
          'environment variable BILLING_CLIENT_KEY does not hold the private key for the certificate in BILLING_CLIENT_CERT',
      })
    }
    expect(JSON.stringify(rows)).not.toContain('MII')

    const notPem = buildEnvironmentRows(catalog, { BILLING_CLIENT_CERT: 'nope', BILLING_CLIENT_KEY: KEY_PEM })
    expect(notPem.find((r) => r.name === 'BILLING_CLIENT_CERT')?.status).toBe('invalid')
    expect(JSON.stringify(notPem)).not.toContain('nope')
  })

  it('hides a variable that one system uses as a base URL and another as a client key', () => {
    const shared: Catalog = {
      systems: [
        { displayName: 'A', slug: 'a', baseUrlEnv: 'SHARED', port: 4005, endpoints: [] },
        { displayName: 'B', slug: 'b', baseUrlEnv: 'B_URL', port: 4006, clientCertEnv: 'B_CERT', clientKeyEnv: 'SHARED', endpoints: [] },
      ],
    }
    const row = buildEnvironmentRows(shared, { SHARED: KEY_PEM }).find((r) => r.name === 'SHARED')
    expect(row?.value).toBe('Hidden')
  })

  // Asserted against the parser rather than a literal: the failure this guards
  // is the page and the parser disagreeing, which is silent — the page just
  // states a default the server does not apply.
  it('declares the UNMOCKED_USERS default the parser actually applies', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'UNMOCKED_USERS')).toMatchObject({
      status: 'default',
      value: `(default: ${parseUnmockedUsers(undefined)})`,
    })
  })

  it('declares the UNMATCHED_ENDPOINTS default the parser actually applies', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'UNMATCHED_ENDPOINTS')).toMatchObject({
      status: 'default',
      value: `(default: ${parseUnmatchedEndpoints(undefined)})`,
    })
  })

  it('declares the BIND_ADDRESS default the parser actually applies', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'BIND_ADDRESS')).toMatchObject({
      category: 'System',
      status: 'default',
      value: `(default: ${parseBindAddress(undefined)})`,
    })
  })

  it('shows a set BIND_ADDRESS as set', () => {
    const rows = buildEnvironmentRows(catalog, { BIND_ADDRESS: '127.0.0.1' })

    expect(rows.find((row) => row.name === 'BIND_ADDRESS')).toMatchObject({
      status: 'set',
      value: '127.0.0.1',
    })
  })

  it('includes possible values for enum environment variables', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'PASSTHROUGH_AS_DEFAULT')?.possibleValues).toEqual([
      'true',
      'false',
    ])
    expect(rows.find((row) => row.name === 'UNMOCKED_USERS')?.possibleValues).toEqual([
      'ERROR',
      'DEFAULT_MOCK',
      'REAL',
    ])
    expect(rows.find((row) => row.name === 'UNMATCHED_ENDPOINTS')?.possibleValues).toEqual([
      'ERROR',
      'REAL',
    ])
    expect(rows.find((row) => row.name === 'MOCK_CONSOLE_LOG_LEVEL')?.possibleValues).toEqual([
      'info',
      'warn',
      'error',
    ])
    expect(rows.find((row) => row.name === 'MOCK_LOG_FORMAT')?.possibleValues).toEqual([
      'text',
      'json',
    ])
    expect(rows.find((row) => row.name === 'MONGODB_DB')?.possibleValues).toBeUndefined()
  })

  it('groups app variables into their display categories', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'MONGODB_DB')?.category).toBe('System')
    expect(rows.find((row) => row.name === 'MONGODB_CONNECTION_STRING')?.category).toBe('System')
    expect(rows.find((row) => row.name === 'MOCK_CONSOLE_LOG_LEVEL')?.category).toBe('System')
    expect(rows.find((row) => row.name === 'MOCK_LOG_FORMAT')?.category).toBe('System')
    expect(rows.find((row) => row.name === 'PASSTHROUGH_TIMEOUT_MS')?.category).toBe('Routing')
    expect(rows.find((row) => row.name === 'PASSTHROUGH_AS_DEFAULT')?.category).toBe('Routing')
    expect(rows.find((row) => row.name === 'HELLO_SYSTEM_URL')?.category).toBe('Upstream')
  })

  it('marks unset optional values with their default', () => {
    const rows = buildEnvironmentRows(catalog, {})

    expect(rows.find((row) => row.name === 'MONGODB_DB')).toMatchObject({
      value: '(default: mockDB)',
      status: 'default',
    })
    expect(rows.find((row) => row.name === 'HELLO_SYSTEM_URL')).toMatchObject({
      value: '(not set)',
      status: 'unset',
    })
  })

  it('includes RESOLVER_HISTORY_LIMIT with a default of 10', () => {
    const rows = buildEnvironmentRows({ systems: [] }, {})
    const row = rows.find((r) => r.name === 'RESOLVER_HISTORY_LIMIT')
    expect(row?.value).toBe('(default: 10)')
  })

  it('surfaces all three retention windows with their 1d defaults', () => {
    const rows = buildEnvironmentRows({ systems: [] }, { REQUEST_LOG_TTL_DURATION: '7d' })

    expect(rows.find((r) => r.name === 'RESOLVER_HISTORY_TTL_DURATION')).toMatchObject({
      value: '(default: 1d)',
      status: 'default',
      category: 'Routing',
    })
    expect(rows.find((r) => r.name === 'PROFILE_KEY_TTL_DURATION')).toMatchObject({
      value: '(default: 1d)',
      status: 'default',
      category: 'Routing',
    })
    expect(rows.find((r) => r.name === 'PROFILE_API_TTL_DURATION')).toMatchObject({
      value: '(default: 1d)',
      status: 'default',
      category: 'Routing',
    })
    expect(rows.find((r) => r.name === 'REQUEST_LOG_TTL_DURATION')).toMatchObject({
      value: '7d',
      status: 'set',
      category: 'System',
    })
  })
})
