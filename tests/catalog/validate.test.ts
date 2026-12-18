import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loadCatalog } from '../../src/lib/catalog/load'
import type { Catalog, EndpointDef } from '../../src/lib/catalog/types'
import { validateAppConfig, validateCatalog } from '../../src/lib/catalog/validate'

const tmpDirs: string[] = []

function tmpCatalogDir(files: Record<string, unknown> = {}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mock-fixtures-'))
  tmpDirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, typeof content === 'string' ? content : JSON.stringify(content))
  }
  return dir
}

afterEach(() => {
  while (tmpDirs.length) fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true })
})

function endpoint(overrides: Partial<EndpointDef> = {}): EndpointDef {
  return {
    slug: 'hello_world',
    displayName: 'Hello World',
    method: 'POST',
    path: '/hello/world',
    profileIdSelector: '$.customerId',
    scenarios: { default: { displayName: 'Success' } },
    resolverScenarios: [],
    ...overrides,
  }
}

function catalog(endpoints: EndpointDef[]): Catalog {
  return { systems: [{ displayName: 'Test System', slug: 'test-system', baseUrlEnv: 'TEST_URL', port: 4001, endpoints }] }
}

function validateCatalogWith(
  fixture: { body: unknown; headers?: unknown },
  opts: { endpointFunctions?: string } = {},
): string[] {
  const sys = 'test-system'
  const ep = 'hello_world'
  const files: Record<string, unknown> = {
    [`${sys}/_system.json`]: { displayName: 'Test System', baseUrlEnv: 'TEST_URL', port: 4002 },
    [`${sys}/${ep}/_endpoint.json`]: {
      displayName: 'Hello World',
      method: 'POST',
      path: '/hello/world',
      mockType: 'global',
    },
    [`${sys}/${ep}/default.json`]: { status: 200, ...fixture },
  }
  if (opts.endpointFunctions !== undefined) {
    files[`${sys}/${ep}/_functions.mjs`] = opts.endpointFunctions
  }
  const dir = tmpCatalogDir(files)
  return validateCatalog(loadCatalog(dir), dir).errors
}

const GOOD_FIXTURE = { status: 200, body: { ok: true } }
const globalEndpoint = (overrides: Partial<EndpointDef> = {}) =>
  ({
    slug: 'oauth_token',
    displayName: 'OAuth Token',
    method: 'POST',
    path: '/oauth/token',
    mockType: 'global',
    scenarios: { default: 'Token' },
    resolverScenarios: [],
    ...overrides,
  }) as EndpointDef

describe('validateCatalog', () => {
  it('passes a valid catalog + fixtures', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(validateCatalog(catalog([endpoint()]), dir).errors).toEqual([])
  })

  it('accepts a fixture with a valid delay', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, delay: '400ms', body: { ok: true } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors).toEqual([])
  })

  it('rejects a fixture with a malformed delay', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, delay: '400', body: { ok: true } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors.join('\n')).toMatch(
      /invalid delay "400"/,
    )
  })

  it('flags a missing fixture for a declared scenario', () => {
    const dir = tmpCatalogDir()
    const { errors } = validateCatalog(catalog([endpoint()]), dir)
    expect(errors.join('\n')).toMatch(/missing fixture.*default/)
  })

  it('flags an invalid selector and a path: selector without a template param', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(catalog([endpoint({ profileIdSelector: 'nope' })]), dir).errors.join('\n'),
    ).toMatch(/selector/)
    expect(
      validateCatalog(catalog([endpoint({ profileIdSelector: 'path:customerId' })]), dir).errors.join(
        '\n',
      ),
    ).toMatch(/path:customerId.*no matching/)
  })

  it('allows bearer profile selectors and rejects malformed bearer claims', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(catalog([endpoint({ profileIdSelector: 'bearer' })]), dir).errors,
    ).toEqual([])
    expect(
      validateCatalog(catalog([endpoint({ profileIdSelector: 'bearer:sub' })]), dir).errors,
    ).toEqual([])
    expect(
      validateCatalog(catalog([endpoint({ profileIdSelector: 'bearer:sub.name' })]), dir).errors.join(
        '\n',
      ),
    ).toMatch(/invalid bearer claim selector/)
  })

  it('keeps bearer selectors out of captures and profile-key nesting', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'token', keySelector: 'bearer' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/keySelector/)
    expect(
      validateCatalog(
        catalog([endpoint({ profileIdSelector: 'profileKey:token:bearer' })]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/selector/)
  })

  it('allows a global endpoint without a profile selector', () => {
    const dir = tmpCatalogDir({ 'test-system/oauth_token/default.json': GOOD_FIXTURE })
    expect(validateCatalog(catalog([globalEndpoint()]), dir).errors).toEqual([])
  })

  it('rejects profile-only configuration on a global endpoint', () => {
    const dir = tmpCatalogDir({ 'test-system/oauth_token/default.json': GOOD_FIXTURE })
    const errors = validateCatalog(
      catalog([
        globalEndpoint({
          profileIdSelector: '$.customerId',
          captureProfileKeys: [{ namespace: 'event-id', keySelector: '$.eventID' }],
        } as Partial<EndpointDef>),
      ]),
      dir,
    ).errors.join('\n')
    expect(errors).toMatch(/global.*profileIdSelector/)
    expect(errors).toMatch(/global.*captureProfileKeys/)
  })

  it('requires profiled endpoints to have a profile selector', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    const profiledWithoutSelector = {
      ...endpoint(),
      mockType: 'profiled',
      profileIdSelector: undefined,
    } as unknown as EndpointDef
    expect(validateCatalog(catalog([profiledWithoutSelector]), dir).errors.join('\n')).toMatch(
      /profileIdSelector/,
    )
  })

  it('validates captureProfileKeys selectors and namespaces', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'event-id', keySelector: '$.eventID' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors,
    ).toEqual([])

    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'EventID', keySelector: '$.eventID' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/namespace/)

    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'event-id', keySelector: 'bearer' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/keySelector/)

    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'event-id', keySelector: 'header:x-event-id' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors,
    ).toEqual([])
  })

  it('validates path selectors inside profileKey and captureProfileKeys', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })

    expect(
      validateCatalog(
        catalog([
          endpoint({
            path: '/events/{eventId}',
            profileIdSelector: 'profileKey:event-id:path:eventId',
          }),
        ]),
        dir,
      ).errors,
    ).toEqual([])

    expect(
      validateCatalog(
        catalog([endpoint({ profileIdSelector: 'profileKey:event-id:path:eventId' })]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/path:eventId.*no matching/)

    expect(
      validateCatalog(
        catalog([
          endpoint({
            captureProfileKeys: [{ namespace: 'event-id', keySelector: 'path:eventId' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/path:eventId.*no matching/)
  })

  it('accepts bracket-key body selectors in every selector position, loaded from disk', () => {
    const dir = tmpCatalogDir({
      'test-system/_system.json': { displayName: 'Test System', baseUrlEnv: 'TEST_URL', port: 4003 },
      'test-system/assess/_endpoint.json': {
        displayName: 'Assess',
        method: 'POST',
        path: '/assess',
        profileIdSelector: "$['assessment-request']['customer-id']",
        captureProfileKeys: [
          { namespace: 'event-id', keySelector: "$['assessment-request']['transaction-id']" },
        ],
      },
      'test-system/assess/default.json': {
        status: 200,
        body: { txn: "{{$['assessment-request']['transaction-id']}}" },
      },
      'test-system/callback/_endpoint.json': {
        displayName: 'Callback',
        method: 'POST',
        path: '/callback',
        profileIdSelector: "profileKey:event-id:$['assessment-request']['transaction-id']",
      },
      'test-system/callback/default.json': {
        status: 200,
        body: { txn: '{{$["assessment-request"]["transaction-id"] | upper}}' },
      },
    })
    expect(validateCatalog(loadCatalog(dir), dir).errors).toEqual([])
  })

  it('rejects malformed bracket selectors with the reason, wherever they appear', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    const errorsFor = (overrides: Partial<EndpointDef>) =>
      validateCatalog(catalog([endpoint(overrides)]), dir).errors.join('\n')

    expect(errorsFor({ profileIdSelector: "$['assessment-request" })).toMatch(
      /invalid body selector.*unterminated quoted key/,
    )
    expect(errorsFor({ profileIdSelector: "profileKey:event-id:$['']" })).toMatch(/empty quoted key/)
    expect(
      errorsFor({
        captureProfileKeys: [{ namespace: 'event-id', keySelector: `$["a']` }],
      } as Partial<EndpointDef>),
    ).toMatch(/captureProfileKeys\[0\]\.keySelector.*unterminated quoted key/)

    const fixtureDir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { a: "{{$['a'b']}}" } },
    })
    expect(validateCatalog(catalog([endpoint()]), fixtureDir).errors.join('\n')).toMatch(
      /expected "\]" after quoted key/,
    )
  })

  it('rejects captureProfileKeys on endpoints resolved through profileKey mappings', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(
        catalog([
          endpoint({
            profileIdSelector: 'profileKey:event-id:$.eventID',
            captureProfileKeys: [{ namespace: 'other-id', keySelector: '$.otherID' }],
          } as Partial<EndpointDef>),
        ]),
        dir,
      ).errors.join('\n'),
    ).toMatch(/captureProfileKeys.*direct profile/)
  })

  it('flags an invalid path template and ambiguous endpoints', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    expect(
      validateCatalog(catalog([endpoint({ path: 'hello/world' })]), dir).errors.join('\n'),
    ).toMatch(/path template/)
    const dir2 = tmpCatalogDir({
      'test-system/a/default.json': GOOD_FIXTURE,
      'test-system/b/default.json': GOOD_FIXTURE,
    })
    const { errors } = validateCatalog(
      catalog([
        endpoint({ slug: 'a', path: '/customers/{id}' }),
        endpoint({ slug: 'b', path: '/customers/recent' }),
      ]),
      dir2,
    )
    expect(errors.join('\n')).toMatch(/ambiguous endpoints/)
  })

  it('lets two systems declare the same method and path, global endpoints included', () => {
    const dir = tmpCatalogDir({
      'test-system/a/default.json': GOOD_FIXTURE,
      'other-system/a/default.json': GOOD_FIXTURE,
    })
    const shared = endpoint({ slug: 'a', path: '/customers/{id}', mockType: 'global' })
    const { errors } = validateCatalog(
      {
        systems: [
          { displayName: 'Test System', slug: 'test-system', baseUrlEnv: 'TEST_URL', port: 4001, endpoints: [shared] },
          { displayName: 'Other System', slug: 'other-system', baseUrlEnv: 'OTHER_URL', port: 4002, endpoints: [shared] },
        ],
      },
      dir,
    )
    expect(errors.join('\n')).not.toMatch(/ambiguous endpoints/)
  })

  it('flags scenarios missing the required "default" key', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/success.json': GOOD_FIXTURE })
    const { errors } = validateCatalog(
      catalog([endpoint({ scenarios: { success: { displayName: 'Success' } } })]),
      dir,
    )
    expect(errors.join('\n')).toMatch(/missing required "default" scenario/)
  })

  it('flags a "real" scenario fixture', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': GOOD_FIXTURE,
      'test-system/hello_world/real.json': GOOD_FIXTURE,
    })
    const { errors } = validateCatalog(
      catalog([endpoint({ scenarios: { default: { displayName: 'Success' }, real: { displayName: 'Passthrough' } } })]),
      dir,
    )
    expect(errors.join('\n')).toMatch(/"real" must not exist/)
  })

  it('skips fixture checks for resolver-backed scenario slugs', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': GOOD_FIXTURE,
    })
    const { errors } = validateCatalog(
      catalog([
        endpoint({
          scenarios: { default: { displayName: 'Success' }, 'by-amount': { displayName: 'Routes by amount' } },
          resolverScenarios: ['by-amount'],
        }),
      ]),
      dir,
    )
    // "by-amount" is resolver-backed, so no missing-fixture error is raised.
    expect(errors).toEqual([])
  })

  it('accepts default.ts as the required default scenario', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/success.json': GOOD_FIXTURE,
    })
    const { errors } = validateCatalog(
      catalog([
        endpoint({
          scenarios: { default: { displayName: 'Default (resolver)' }, success: { displayName: 'Success' } },
          resolverScenarios: ['default'],
        }),
      ]),
      dir,
    )
    expect(errors).toEqual([])
  })

  it('rejects real.ts the same as real.json', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': GOOD_FIXTURE,
    })
    const { errors } = validateCatalog(
      catalog([
        endpoint({
          scenarios: { default: { displayName: 'Success' }, real: { displayName: 'Passthrough (resolver)' } },
          resolverScenarios: ['real'],
        }),
      ]),
      dir,
    )
    expect(errors).toContainEqual(expect.stringContaining('scenario "real" must not exist'))
  })

  it('rejects an endpoint whose scenarios are all resolver-backed', () => {
    const dir = tmpCatalogDir()
    const { errors } = validateCatalog(
      catalog([
        endpoint({
          scenarios: { default: { displayName: 'Default (resolver)' } },
          resolverScenarios: ['default'],
        }),
      ]),
      dir,
    )
    expect(errors).toContainEqual(
      expect.stringContaining('declare at least one fixture-backed scenario'),
    )
  })

  it('flags invalid fixture shape, malformed placeholders, and undeclared path placeholders', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { body: {} }, // no status
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors.join('\n')).toMatch(/numeric "status"/)

    // "banana" parses fine as a zero-arg call — it's now scoped-function
    // validation that rejects it (see "placeholder function scoping" below).
    // A malformed function name is what still fails to parse at all.
    const dir2 = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { x: '{{123bad}}' } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir2).errors.join('\n')).toMatch(/invalid placeholder/)

    const dir3 = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { x: '{{path:cid}}' } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir3).errors.join('\n')).toMatch(
      /undeclared path param/,
    )
  })

  it('accepts a valid now offset placeholder and rejects a malformed one', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { x: '{{now+3d:iso}}' } },
    })
    const { errors } = validateCatalog(catalog([endpoint()]), dir)
    expect(errors).toEqual([])

    const dir2 = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { x: '{{now+3x:iso}}' } },
    })
    expect(
      validateCatalog(catalog([endpoint()]), dir2).errors.some((e) =>
        e.includes('invalid placeholder "{{now+3x:iso}}"'),
      ),
    ).toBe(true)
  })

  it('accepts a header placeholder and rejects one reading a credential header', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': {
        status: 200,
        headers: { 'x-request-id': '{{header:x-request-id}}' },
        body: { trace: '{{header:traceparent}}' },
      },
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors).toEqual([])

    const dir2 = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { x: '{{header:cookie}}' } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir2).errors.join('\n')).toMatch(
      /invalid placeholder "\{\{header:cookie\}\}"/,
    )
  })

  it('builds a fixture cache keyed by file path', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    const { errors, fixtures } = validateCatalog(catalog([endpoint()]), dir)
    expect(errors).toEqual([])
    expect(fixtures.get(path.join(dir, 'test-system', 'hello_world', 'default.json'))).toEqual(
      GOOD_FIXTURE,
    )
  })

  it('validates the real catalog tree', () => {
    const catalogRoot = path.join(__dirname, '../../catalog')
    expect(validateCatalog(loadCatalog(catalogRoot), catalogRoot).errors).toEqual([])
  })
})

describe('validateCatalog placeholder function scoping', () => {
  it('rejects a placeholder calling an unknown function', () => {
    const errors = validateCatalogWith({ body: { x: '{{bogusFn:$.a}}' } })
    expect(errors.join('\n')).toMatch(/unknown function "bogusFn"/)
  })

  it('accepts a placeholder calling a function defined in that endpoint scope', () => {
    const errors = validateCatalogWith(
      { body: { x: '{{mine:$.a}}' } },
      { endpointFunctions: `export function mine(c, a) { return a }` },
    )
    expect(errors).toEqual([])
  })

  it('still flags an undeclared path param', () => {
    const errors = validateCatalogWith({ body: { x: '{{path:missing}}' } })
    expect(errors.join('\n')).toMatch(/undeclared path param/)
  })

  it('rejects a syntactic form used as a call (piped now)', () => {
    const errors = validateCatalogWith({ body: { x: '{{$.a | now:iso}}' } })
    expect(errors.join('\n')).toMatch(/unknown function "now"/)
  })

  it('rejects bare {{now}} (reserved, but not callable)', () => {
    const errors = validateCatalogWith({ body: { x: '{{now}}' } })
    expect(errors.join('\n')).toMatch(/unknown function "now"/)
  })

  it('rejects a built-in called with the wrong argument count', () => {
    expect(validateCatalogWith({ body: { x: '{{$.a | default}}' } }).join('\n')).toMatch(
      /calls built-in "default" with 1 argument\(s\), expected 2/,
    )
    expect(validateCatalogWith({ body: { x: '{{$.a | default:x:y}}' } }).join('\n')).toMatch(
      /expected 2/,
    )
    expect(validateCatalogWith({ body: { x: '{{$.a | upper:extra}}' } }).join('\n')).toMatch(
      /calls built-in "upper" with 2 argument\(s\), expected 1/,
    )
  })

  it('accepts bare {{uuid}} in a body and a header', () => {
    expect(
      validateCatalogWith({ body: { id: '{{uuid}}' }, headers: { 'x-id': '{{uuid | upper}}' } }),
    ).toEqual([])
  })

  it('accepts a grouped {{uuid:X}} in a body, a nested array, and a header (#36)', () => {
    expect(
      validateCatalogWith({
        body: {
          bookingId: '{{uuid:booking}}',
          auditId: '{{uuid}}',
          legs: [{ bookingId: '{{uuid:booking}}' }],
          empty: '{{uuid:}}',
          numeric: '{{uuid:1}}',
        },
        headers: { location: '/bookings/{{uuid:booking}}' },
      }),
    ).toEqual([])
  })

  it('rejects {{uuid}} piped a value — a source takes no input, so it is a non-literal argument (#36)', () => {
    expect(validateCatalogWith({ body: { x: '{{$.a | uuid}}' } }).join('\n')).toMatch(
      /passes a non-literal argument to built-in "uuid"/,
    )
  })

  it('rejects a selector argument to {{uuid}} — group names are literals only (#36)', () => {
    expect(validateCatalogWith({ body: { x: '{{uuid:$.orderId}}' } }).join('\n')).toMatch(
      /passes a non-literal argument to built-in "uuid"/,
    )
  })

  it('rejects {{uuid:X}} with a piped value — two arguments is outside uuid\'s 0-1 range (#36)', () => {
    expect(validateCatalogWith({ body: { x: '{{$.a | uuid:booking}}' } }).join('\n')).toMatch(
      /calls built-in "uuid" with 2 argument\(s\), expected 0-1/,
    )
  })

  it('accepts a correctly-arited default, including in a header placeholder', () => {
    expect(
      validateCatalogWith({
        body: { x: "{{$.a | default:'N/A'}}" },
        headers: { 'x-who': '{{$.a | default:anon}}' },
      }),
    ).toEqual([])
  })

  it('leaves custom function arity unchecked', () => {
    const errors = validateCatalogWith(
      { body: { x: '{{mine:$.a:1:2:3}}' } },
      { endpointFunctions: `export function mine(c, a) { return a }` },
    )
    expect(errors).toEqual([])
  })
})

describe('validateCatalog faker/pick placeholders (#15)', () => {
  it('accepts an exposed zero-arg faker method and a parameterized one', () => {
    expect(
      validateCatalogWith({ body: { a: '{{faker:person.fullName}}', b: '{{faker:number.int:1:100}}' } }),
    ).toEqual([])
  })

  it('rejects a helpers/utility faker method', () => {
    expect(
      validateCatalogWith({ body: { a: '{{faker:helpers.arrayElement:x:y}}' } }).join('\n'),
    ).toMatch(/faker method .* is not exposed/)
  })

  it('rejects an unknown faker method', () => {
    expect(validateCatalogWith({ body: { a: '{{faker:person.nope}}' } }).join('\n')).toMatch(
      /unknown faker method/,
    )
  })

  it('rejects args to a zero-arg faker method', () => {
    expect(validateCatalogWith({ body: { a: '{{faker:person.fullName:3}}' } }).join('\n')).toMatch(
      /takes no arguments/,
    )
  })

  it('rejects number.int with a bad range', () => {
    expect(validateCatalogWith({ body: { a: '{{faker:number.int:100:1}}' } }).join('\n')).toMatch(
      /min .* max/,
    )
  })

  it('rejects a non-literal faker method name or param', () => {
    expect(validateCatalogWith({ body: { a: '{{uuid | faker:person.fullName}}' } }).join('\n')).toMatch(
      /non-literal argument/,
    )
  })

  it('rejects a prototype method masquerading as a faker method', () => {
    expect(validateCatalogWith({ body: { a: '{{faker:person.toString}}' } }).join('\n')).toMatch(
      /unknown faker method/,
    )
    expect(validateCatalogWith({ body: { a: '{{faker:person.constructor}}' } }).join('\n')).toMatch(
      /unknown faker method/,
    )
  })

  it('accepts pick with >=1 literal and rejects a piped/selector arg', () => {
    expect(validateCatalogWith({ body: { a: '{{pick:red:green:blue}}' } })).toEqual([])
    expect(validateCatalogWith({ body: { a: '{{$.x | pick:red}}' } }).join('\n')).toMatch(
      /non-literal argument/,
    )
  })
})

describe('validateCatalog omit positions (#24)', () => {
  it('accepts omit as the whole value of an object property or header', () => {
    expect(
      validateCatalogWith({
        body: { middleName: '{{$.middleName | omit}}', name: '{{$.name}}' },
        headers: { 'x-trace': '{{header:x-trace | omit}}' },
      }),
    ).toEqual([])
  })

  it('accepts omit after an upstream transform', () => {
    expect(validateCatalogWith({ body: { x: '{{$.x | trim | omit}}' } })).toEqual([])
  })

  it('rejects omit inside a larger string', () => {
    expect(validateCatalogWith({ body: { x: 'hi {{$.x | omit}}!' } }).join('\n')).toMatch(
      /must be the entire value of a field/,
    )
  })

  it('rejects omit that is not the final stage', () => {
    expect(validateCatalogWith({ body: { x: '{{$.x | omit | upper}}' } }).join('\n')).toMatch(
      /must end with "omit"/,
    )
  })

  it('rejects omit as an array element', () => {
    expect(validateCatalogWith({ body: { xs: ['{{$.x | omit}}'] } }).join('\n')).toMatch(
      /not allowed in an array/,
    )
  })

  it('rejects omit as the entire response body', () => {
    expect(validateCatalogWith({ body: '{{$.x | omit}}' }).join('\n')).toMatch(
      /cannot be the whole response/,
    )
  })

  it('still catches a bad arity on omit', () => {
    expect(validateCatalogWith({ body: { x: '{{$.x | omit:extra}}' } }).join('\n')).toMatch(
      /built-in "omit" with 2 argument\(s\), expected 1/,
    )
  })
})

describe('validateCatalog with _schema.json', () => {
  const OP = {
    responses: {
      '200': {
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['ok'],
              properties: { ok: { type: 'boolean' }, customerId: { type: 'string' } },
            },
          },
        },
      },
    },
  }

  it('passes fixtures that satisfy the response schema', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    const { errors, schemas } = validateCatalog(catalog([endpoint({ schema: OP })]), dir)
    expect(errors).toEqual([])
    expect(schemas.get('test-system/hello_world')).toBeDefined()
  })

  it('flags a fixture whose literal body violates the schema', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { ok: 'yes' } },
    })
    const { errors } = validateCatalog(catalog([endpoint({ schema: OP })]), dir)
    expect(errors.join('\n')).toMatch(/does not match _schema\.json/)
    expect(errors.join('\n')).toContain('$.ok')
  })

  it('treats placeholder values as wildcards', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': {
        status: 200,
        body: { ok: '{{$.flag}}', customerId: '{{$.customerId}}' },
      },
    })
    expect(validateCatalog(catalog([endpoint({ schema: OP })]), dir).errors).toEqual([])
  })

  it('flags a fixture status with no matching response key', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': GOOD_FIXTURE,
      'test-system/hello_world/failure.json': { status: 500, body: { message: 'boom' } },
    })
    const { errors } = validateCatalog(
      catalog([endpoint({ schema: OP, scenarios: { default: { displayName: 'Success' }, failure: { displayName: 'Failure' } } })]),
      dir,
    )
    expect(errors.join('\n')).toMatch(/status 500.*no matching response schema/)
  })

  it('reports schema compile failures as startup errors', () => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': GOOD_FIXTURE })
    const bad = {
      requestBody: { content: { 'application/json': { schema: { type: 'not-a-type' } } } },
    }
    const { errors, schemas } = validateCatalog(catalog([endpoint({ schema: bad })]), dir)
    expect(errors.join('\n')).toMatch(/invalid JSON Schema/)
    expect(schemas.size).toBe(0)
  })

  it('does nothing without a _schema.json (schemas registry is empty)', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { ok: 'not-even-a-boolean' } },
    })
    const { errors, schemas } = validateCatalog(catalog([endpoint()]), dir)
    expect(errors).toEqual([])
    expect(schemas.size).toBe(0)
  })
})

describe('validateCatalog optional-field lint (#27)', () => {
  // A request schema requiring `id`, leaving `middleName` optional, plus a
  // permissive response schema so only the presence lint is in play.
  const op = (requestSchema: unknown) => ({
    requestBody: { content: { 'application/json': { schema: requestSchema } } },
    responses: { '200': { content: { 'application/json': { schema: { type: 'object' } } } } },
  })
  const OBJ = { type: 'object', required: ['id'], properties: { id: {}, middleName: {} } }
  const run = (body: unknown, requestSchema: unknown = OBJ): string[] => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': { status: 200, body } })
    return validateCatalog(catalog([endpoint({ schema: op(requestSchema) })]), dir).errors
  }

  it('flags an optional body field read with no fallback, but not the required one', () => {
    const out = run({ id: '{{$.id}}', middleName: '{{$.middleName}}' }).join('\n')
    expect(out).toMatch(/placeholder "\{\{\$\.middleName\}\}".*\$\.middleName.*lets callers omit/)
    expect(out).not.toMatch(/\{\{\$\.id\}\}/)
  })

  it('names all three remedies', () => {
    const out = run({ middleName: '{{$.middleName}}' }).join('\n')
    expect(out).toMatch(/\| omit/)
    expect(out).toMatch(/\| default:/)
    expect(out).toMatch(/required/)
  })

  it('does not flag when default or omit is in the chain', () => {
    expect(run({ a: "{{$.middleName | default:'N/A'}}" })).toEqual([])
    expect(run({ a: '{{$.middleName | omit}}' })).toEqual([])
  })

  it('flags an optional selector in a call-argument position', () => {
    // `{{upper:$.middleName}}` reads $.middleName as upper's argument.
    expect(run({ a: '{{upper:$.middleName}}' }).join('\n')).toMatch(/\$\.middleName.*lets callers omit/)
  })

  it('flags an optional hyphenated field and names it in bracket form', () => {
    const kebab = { type: 'object', required: ['customer-id'], properties: { 'customer-id': {}, 'middle-name': {} } }
    const out = run({ a: "{{$['middle-name']}}", b: '{{$["customer-id"]}}' }, kebab).join('\n')
    expect(out).toMatch(/\$\['middle-name'\].*lets callers omit/)
    expect(out).not.toMatch(/customer-id/)
  })

  it('does not flag a field absent from a schema (no request schema)', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { a: '{{$.middleName}}' } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors).toEqual([])
  })

  it('skips silently when a combinator makes presence undecidable', () => {
    const combinator = { anyOf: [OBJ] }
    expect(run({ a: '{{$.middleName}}' }, combinator)).toEqual([])
  })

  it('does not flag an array-index selector', () => {
    const arr = {
      type: 'object',
      required: ['xs'],
      properties: { xs: { type: 'array', items: {} } },
    }
    expect(run({ a: '{{$.xs[0]}}' }, arr)).toEqual([])
  })

  it('flags a _spec-style $ref/$defs request schema identically', () => {
    const refSchema = {
      $ref: '#/$defs/Body',
      $defs: { Body: { type: 'object', required: ['id'], properties: { id: {}, middleName: {} } } },
    }
    expect(run({ a: '{{$.middleName}}' }, refSchema).join('\n')).toMatch(/\$\.middleName.*lets callers omit/)
    expect(run({ a: '{{$.id}}' }, refSchema)).toEqual([])
  })
})

describe('validateCatalog optional-parameter lint (#52)', () => {
  // Declared parameters spanning both required-ness states in each location,
  // plus a permissive response schema so only the presence lint is in play.
  const PARAMS = [
    { name: 'cursor', in: 'query', required: true, schema: { type: 'string' } },
    { name: 'limit', in: 'query', schema: { type: 'string' } },
    { name: 'x-trace', in: 'header', required: true, schema: { type: 'string' } },
    { name: 'x-priority', in: 'header', schema: { type: 'string' } },
  ]
  const op = {
    parameters: PARAMS,
    responses: { '200': { content: { 'application/json': { schema: { type: 'object' } } } } },
  }
  const run = (body: unknown): string[] => {
    const dir = tmpCatalogDir({ 'test-system/hello_world/default.json': { status: 200, body } })
    return validateCatalog(catalog([endpoint({ schema: op })]), dir).errors
  }

  it('flags an optional query parameter read with no fallback', () => {
    const out = run({ a: '{{query:limit}}' }).join('\n')
    expect(out).toMatch(/placeholder "\{\{query:limit\}\}".*query:limit.*lets callers omit/)
  })

  it('flags an optional header parameter read with no fallback', () => {
    expect(run({ a: '{{header:x-priority}}' }).join('\n')).toMatch(
      /header:x-priority.*lets callers omit/,
    )
  })

  it('does not flag a parameter declared required', () => {
    expect(run({ a: '{{query:cursor}}', b: '{{header:x-trace}}' })).toEqual([])
  })

  it('stays silent on a parameter the schema does not declare', () => {
    expect(run({ a: '{{query:undeclared}}', b: '{{header:x-undeclared}}' })).toEqual([])
  })

  it('does not flag when default or omit is in the chain', () => {
    expect(run({ a: "{{query:limit | default:'10'}}" })).toEqual([])
    expect(run({ a: '{{query:limit | omit}}' })).toEqual([])
  })

  it('names all three remedies', () => {
    const out = run({ a: '{{query:limit}}' }).join('\n')
    expect(out).toMatch(/\| omit/)
    expect(out).toMatch(/\| default:/)
    expect(out).toMatch(/required/)
  })

  it('flags an optional parameter piped through a transform', () => {
    // Parameter selectors can only start a chain (they are not valid call
    // arguments), so the piped form is the shape this lint meets in the wild.
    expect(run({ a: '{{query:limit | upper}}' }).join('\n')).toMatch(
      /query:limit.*lets callers omit/,
    )
  })

  it('matches header selectors case-insensitively against the declared name', () => {
    // Selector names lower-case at parse time; declaredParams() lower-cases too.
    expect(run({ a: '{{header:X-Priority}}' }).join('\n')).toMatch(/lets callers omit/)
  })

  it('never flags a path parameter — path parameters are always required', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { a: '{{path:thingId}}' } },
    })
    const withPath = catalog([
      endpoint({
        path: '/things/{thingId}',
        schema: {
          parameters: [{ name: 'thingId', in: 'path', schema: { type: 'string' } }],
          responses: { '200': { content: { 'application/json': { schema: { type: 'object' } } } } },
        },
      }),
    ])
    expect(validateCatalog(withPath, dir).errors).toEqual([])
  })

  it('stays silent when the endpoint has no schema at all', () => {
    const dir = tmpCatalogDir({
      'test-system/hello_world/default.json': { status: 200, body: { a: '{{query:limit}}' } },
    })
    expect(validateCatalog(catalog([endpoint()]), dir).errors).toEqual([])
  })
})

describe('validateAppConfig', () => {
  const system = { displayName: 'Test System', slug: 'test-system', baseUrlEnv: 'TEST_URL', port: 4004, endpoints: [endpoint()] }
  const cat: Catalog = { systems: [system] }

  it('passes when PASSTHROUGH_AS_DEFAULT is false, regardless of env', () => {
    expect(validateAppConfig(cat, {}, false)).toEqual([])
  })

  it('flags a missing base URL when PASSTHROUGH_AS_DEFAULT is true', () => {
    const errors = validateAppConfig(cat, {}, true)
    expect(errors.join('\n')).toMatch(/TEST_URL/)
  })

  it('passes when PASSTHROUGH_AS_DEFAULT is true and the base URL is set', () => {
    expect(validateAppConfig(cat, { TEST_URL: 'http://x' }, true)).toEqual([])
  })

  describe('with a client certificate declared', () => {
    const mtls: Catalog = {
      systems: [{ ...system, clientCertEnv: 'TEST_CLIENT_CERT', clientKeyEnv: 'TEST_CLIENT_KEY' }],
    }
    const pem = (name: string) =>
      fs.readFileSync(path.join(__dirname, '../testdata/mtls', name), 'utf8')

    it('ignores unset certificate vars when PASSTHROUGH_AS_DEFAULT is false', () => {
      expect(validateAppConfig(mtls, {}, false)).toEqual([])
    })

    it('flags an unset certificate var when PASSTHROUGH_AS_DEFAULT is true', () => {
      expect(validateAppConfig(mtls, { TEST_URL: 'http://x', TEST_CLIENT_KEY: pem('client.key') }, true)).toEqual([
        'system "Test System": PASSTHROUGH_AS_DEFAULT=true requires a client certificate: environment variable TEST_CLIENT_CERT is not set',
      ])
    })

    it('flags an unparseable key when PASSTHROUGH_AS_DEFAULT is true', () => {
      const errors = validateAppConfig(
        mtls,
        { TEST_URL: 'http://x', TEST_CLIENT_CERT: pem('client.crt'), TEST_CLIENT_KEY: 'nope' },
        true,
      )
      expect(errors.join('\n')).toMatch(/TEST_CLIENT_KEY does not hold an unencrypted PEM private key/)
    })

    it('passes when the certificate and key are set and match', () => {
      expect(
        validateAppConfig(
          mtls,
          { TEST_URL: 'http://x', TEST_CLIENT_CERT: pem('client.crt'), TEST_CLIENT_KEY: pem('client.key') },
          true,
        ),
      ).toEqual([])
    })
  })
})

describe('schema path parameters vs endpoint path', () => {
  const files = (endpointPath: string): Record<string, unknown> => ({
    'sys/_system.json': { displayName: 'Sys', baseUrlEnv: 'TEST_URL', port: 4005 },
    'sys/ep/_endpoint.json': {
      displayName: 'Ep',
      method: 'GET',
      path: endpointPath,
      mockType: 'global',
    },
    // Declares responses too: a schema-bearing endpoint's fixtures must match
    // a response status (existing rule, unchanged by this feature).
    'sys/ep/_schema.json': {
      parameters: [{ name: 'thingId', in: 'path', required: true, schema: { type: 'string' } }],
      responses: { '200': { content: { 'application/json': { schema: { type: 'object' } } } } },
    },
    'sys/ep/default.json': { status: 200, body: { ok: true } },
  })

  it('errors when a declared path parameter has no matching {segment}', () => {
    const dir = tmpCatalogDir(files('/things'))
    const { errors } = validateCatalog(loadCatalog(dir), dir)
    expect(errors).toEqual([
      expect.stringMatching(/path parameter "thingId".*no \{thingId\} segment/),
    ])
  })

  it('passes when the path template declares the parameter', () => {
    const dir = tmpCatalogDir(files('/things/{thingId}'))
    const { errors } = validateCatalog(loadCatalog(dir), dir)
    expect(errors).toEqual([])
  })
})
