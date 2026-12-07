import path from 'node:path'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { Db, MongoClient } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { insertLogEntry } from '../../src/lib/logs/store'
import { ensureIndexes } from '../../src/lib/profiles/store'

let mongod: MongoMemoryServer
let mongo: MongoClient
let db: Db

vi.mock('../../src/lib/profiles/store', async () => {
  const actual =
    await vi.importActual<typeof import('../../src/lib/profiles/store')>('../../src/lib/profiles/store')
  return { ...actual, getDb: async () => db }
})

vi.mock('../../src/lib/runtime', () => ({
  getRuntime: () => ({
    catalogDir: path.join(__dirname, '../testdata/fixtures'),
    passthroughAsDefault: false,
    profileApiTtl: '1d',
    catalog: {
      systems: [
        {
          displayName: 'Test System',
          slug: 'test-system',
          baseUrlEnv: 'TEST_SYSTEM_URL',
          port: 4001,
          endpoints: [
            {
              slug: 'hello_world',
              displayName: 'Hello World',
              method: 'POST',
              path: '/hello/world',
              profileIdSelector: '$.customerId',
              scenarios: {
                default: { displayName: 'Success', status: 200 },
                failure: { displayName: 'Failure' },
              },
              resolverScenarios: [],
            },
            {
              slug: 'token',
              displayName: 'Token',
              method: 'POST',
              path: '/token',
              mockType: 'global',
              scenarios: { default: { displayName: 'Valid' }, expired: { displayName: 'Expired' } },
              resolverScenarios: [],
            },
          ],
        },
      ],
    },
  }),
}))

const mcpRoute = await import('../../src/app/(ui)/mcp/route')
const globalMocksRoute = await import('../../src/app/(ui)/api/global-mocks/route')
const profileRoute = await import('../../src/app/(ui)/api/profiles/[profileId]/route')

type Method = 'GET' | 'POST' | 'DELETE'

function routeFetch(extraHeaders: Record<string, string> = {}) {
  return async (url: string | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers)
    for (const [k, v] of Object.entries(extraHeaders)) headers.set(k, v)
    const request = new Request(url, { ...init, headers })
    return mcpRoute[(request.method as Method) ?? 'POST'](request)
  }
}

async function connect(era: 'modern' | 'legacy'): Promise<Client> {
  const client = new Client(
    { name: 'mcp-test', version: '1.0.0' },
    era === 'modern' ? { versionNegotiation: { mode: { pin: '2026-07-28' } } } : {},
  )
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost:3000/mcp'), { fetch: routeFetch() }),
  )
  return client
}

const EXPECTED_TOOLS = [
  'clear_global_mock',
  'delete_profile',
  'get_log',
  'get_profile',
  'health',
  'list_catalog',
  'list_global_mocks',
  'preview_scenario',
  'put_profile',
  'reset_profile',
  'search_logs',
  'set_global_mock',
]

const READ_ONLY = new Set([
  'get_log',
  'get_profile',
  'health',
  'list_catalog',
  'list_global_mocks',
  'preview_scenario',
  'search_logs',
])
const NON_DESTRUCTIVE_WRITES = new Set(['set_global_mock'])

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  mongo = new MongoClient(mongod.getUri())
  await mongo.connect()
  db = mongo.db('test')
  await ensureIndexes(db)
})

afterAll(async () => {
  await mongo.close()
  await mongod.stop()
})

beforeEach(async () => {
  await db.dropDatabase()
  await ensureIndexes(db)
})

describe.each(['modern', 'legacy'] as const)('MCP server (%s client)', (era) => {
  let client: Client

  beforeEach(async () => {
    client = await connect(era)
  })

  afterEach(async () => {
    await client.close()
  })

  it('speaks the protocol revision it was asked for', () => {
    if (era === 'modern') expect(client.getNegotiatedProtocolVersion()).toBe('2026-07-28')
    else expect(client.getNegotiatedProtocolVersion()).not.toBe('2026-07-28')
  })

  it('lists every tool in a fixed order with honest annotations', async () => {
    const listed = await client.listTools()
    const { tools } = listed
    if (era === 'modern') expect(listed).toMatchObject({ ttlMs: 3_600_000, cacheScope: 'public' })
    expect(tools.map((t) => t.name)).toEqual(EXPECTED_TOOLS)
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint ?? false, tool.name).toBe(READ_ONLY.has(tool.name))
      if (!READ_ONLY.has(tool.name)) {
        expect(tool.annotations?.destructiveHint, tool.name).toBe(!NON_DESTRUCTIVE_WRITES.has(tool.name))
        expect(tool.annotations?.idempotentHint, tool.name).toBe(true)
      }
      expect(tool.outputSchema, tool.name).toBeDefined()
    }
  })

  it('filters the catalog', async () => {
    const result = await client.callTool({ name: 'list_catalog', arguments: { endpoint: 'token' } })
    const { systems } = result.structuredContent as { systems: Array<{ endpoints: Array<{ slug: string }> }> }
    expect(systems).toHaveLength(1)
    expect(systems[0].endpoints.map((e) => e.slug)).toEqual(['token'])
  })

  it('previews a scenario without the highlighted markup', async () => {
    const result = await client.callTool({
      name: 'preview_scenario',
      arguments: { system: 'test-system', endpoint: 'hello_world', scenario: 'default' },
    })
    expect(result.isError).toBeFalsy()
    const { view } = result.structuredContent as { view: Record<string, unknown> }
    expect(view.kind).toBe('fixture')
    expect(view).not.toHaveProperty('html')
  })

  it('sets a global mock that the REST API then reports, and clears it', async () => {
    const set = await client.callTool({
      name: 'set_global_mock',
      arguments: { system: 'test-system', endpoint: 'token', scenario: 'expired' },
    })
    expect(set.structuredContent).toEqual({ system: 'test-system', endpoint: 'token', scenario: 'expired' })

    const rest = await (await globalMocksRoute.GET()).json()
    expect(rest.scenarios).toMatchObject([{ system: 'test-system', endpoint: 'token', scenario: 'expired' }])

    await client.callTool({ name: 'clear_global_mock', arguments: { system: 'test-system', endpoint: 'token' } })
    expect((await (await globalMocksRoute.GET()).json()).scenarios).toEqual([])
  })

  it('reports a domain error with its code instead of failing the call', async () => {
    const result = await client.callTool({
      name: 'set_global_mock',
      arguments: { system: 'test-system', endpoint: 'hello_world', scenario: 'failure' },
    })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('endpoint_not_global')
  })

  it('creates, reads, resets and deletes a profile, visible through REST', async () => {
    const put = await client.callTool({
      name: 'put_profile',
      arguments: { profileId: 'c1', displayName: 'Customer one', endpointScenarios: { hello_world: ['default', 'failure'] } },
    })
    expect(put.isError).toBeFalsy()

    const rest = await profileRoute.GET(new Request('http://x'), { params: Promise.resolve({ profileId: 'c1' }) })
    expect(await rest.json()).toMatchObject({ profileId: 'c1', displayName: 'Customer one' })

    const got = await client.callTool({ name: 'get_profile', arguments: { profileId: 'c1' } })
    expect((got.structuredContent as { profile: { endpointScenarios: unknown } }).profile.endpointScenarios).toEqual({
      hello_world: ['default', 'failure'],
    })

    const reset = await client.callTool({ name: 'reset_profile', arguments: { profileId: 'c1' } })
    expect(reset.structuredContent).toEqual({ profileId: 'c1', reset: true })

    await client.callTool({ name: 'delete_profile', arguments: { profileId: 'c1' } })
    const gone = await client.callTool({ name: 'get_profile', arguments: { profileId: 'c1' } })
    expect(gone.isError).toBe(true)
    expect(JSON.stringify(gone.content)).toContain('profile_not_found')
  })

  it('rejects an invalid profile selection with the REST code', async () => {
    const result = await client.callTool({
      name: 'put_profile',
      arguments: { profileId: 'c2', endpointScenarios: { hello_world: 'nope' } },
    })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('invalid_scenario_selection')
  })

  it('searches logs as summaries and clips bodies in get_log', async () => {
    await insertLogEntry(db, {
      logId: 'lg_mcp_1',
      ts: new Date(),
      kind: 'request',
      profileId: 'c1',
      endpoint: 'hello_world',
      outcome: 'fixture',
      request: { headers: {}, body: { blob: 'x'.repeat(500) }, truncated: false },
      response: { status: 200, headers: {}, body: { ok: true }, truncated: false },
      trace: { scenario: 'default', scenarioSource: 'implicit' },
    })

    const search = await client.callTool({ name: 'search_logs', arguments: { profile: 'c1', minCount: 1, waitMs: 0 } })
    const found = search.structuredContent as { entries: Array<Record<string, unknown>>; matched: boolean }
    expect(found.matched).toBe(true)
    expect(found.entries.map((e) => e.logId)).toEqual(['lg_mcp_1'])
    expect(found.entries[0]).not.toHaveProperty('request')

    const log = await client.callTool({ name: 'get_log', arguments: { logId: 'lg_mcp_1', maxBodyChars: 100 } })
    const { entry } = log.structuredContent as {
      entry: { request: { body: string; clippedFromChars: number }; response: { body: unknown } }
    }
    expect(entry.request.body).toHaveLength(100)
    expect(entry.request.clippedFromChars).toBeGreaterThan(500)
    expect(entry.response.body).toEqual({ ok: true })
  })

  it('reports health', async () => {
    const result = await client.callTool({ name: 'health', arguments: {} })
    expect(result.structuredContent).toMatchObject({ status: 'ok', mongo: 'up' })
  })
})

describe('MCP endpoint request checks', () => {
  const discover = (headers: Record<string, string>) =>
    mcpRoute.POST(
      new Request('http://localhost:3000/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      }),
    )

  it('rejects a browser request from a foreign origin', async () => {
    const res = await discover({ origin: 'https://evil.example' })
    expect(res.status).toBe(403)
  })

  it('accepts a localhost origin', async () => {
    const res = await discover({ origin: 'http://localhost:6274' })
    expect(res.status).not.toBe(403)
  })

  it('pins the Host header only when bound to loopback', async () => {
    const previous = process.env.BIND_ADDRESS
    try {
      process.env.BIND_ADDRESS = '127.0.0.1'
      expect((await discover({ host: 'rebound.example:3000' })).status).toBe(403)
      process.env.BIND_ADDRESS = '0.0.0.0'
      expect((await discover({ host: 'mock-server:3000' })).status).not.toBe(403)
    } finally {
      if (previous === undefined) delete process.env.BIND_ADDRESS
      else process.env.BIND_ADDRESS = previous
    }
  })
})
