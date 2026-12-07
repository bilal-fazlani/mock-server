import { describe, expect, it } from 'vitest'
import { ControlApiError, errorResponse, withControlApiErrors } from '../../src/lib/control-api/errors'

describe('errorResponse', () => {
  it('builds the { error, code } envelope with the given status', async () => {
    const res = errorResponse('scenario "foo" is not declared', 'scenario_not_declared', 400)
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toMatch(/application\/json/)
    expect(await res.json()).toEqual({
      error: 'scenario "foo" is not declared',
      code: 'scenario_not_declared',
    })
  })

  it('carries the status through unchanged for a 404', async () => {
    const res = errorResponse('unknown endpoint a/b', 'unknown_endpoint', 404)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'unknown endpoint a/b', code: 'unknown_endpoint' })
  })
})

describe('withControlApiErrors', () => {
  it('turns a ControlApiError into its envelope and status', async () => {
    const res = await withControlApiErrors(async () => {
      throw new ControlApiError('not_found', 'profile_not_found')
    })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'not_found', code: 'profile_not_found' })
  })

  it('maps a validation code to 400', () => {
    expect(new ControlApiError('bad', 'invalid_ttl').status).toBe(400)
  })

  it('rethrows anything else', async () => {
    await expect(
      withControlApiErrors(async () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
  })
})
