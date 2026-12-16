import { describe, expect, it } from 'vitest'
import {
  invalidLogFilters,
  logSearchApiParams,
  logsHref,
  parseLogSearch,
  withLogSearchFilter,
} from '../../src/app/ui/logs/search'

describe('parseLogSearch', () => {
  it('splits key:value filters from free text, unquoting quoted values', () => {
    expect(parseLogSearch('status:4xx  ord-a profile:"my id" http://x')).toEqual({
      filters: { status: '4xx', profile: 'my id' },
      text: 'ord-a http://x',
    })
  })

  it('drops a filter that has no value yet, instead of searching for it as text', () => {
    expect(parseLogSearch('endpoint:')).toEqual({ filters: {}, text: '' })
  })

  it('reads namespace:key for a known namespace, and leaves any other a:b as text', () => {
    expect(parseLogSearch('order-id:ord-42 status:2xx', ['order-id'])).toEqual({
      filters: { status: '2xx' },
      scopedKey: { namespace: 'order-id', key: 'ord-42' },
      text: '',
    })
    expect(parseLogSearch('order-id:ord-42')).toEqual({ filters: {}, text: 'order-id:ord-42' })
  })
})

describe('logSearchApiParams', () => {
  it('maps each filter onto its /api/logs parameter', () => {
    const params = logSearchApiParams(
      parseLogSearch('status:4xx method:POST profile:a endpoint:e scenario:failure system:s log:lg_1 trace:t key:k is:unmatched hi'),
    )
    expect(Object.fromEntries(params)).toEqual({
      status: '4xx',
      method: 'POST',
      profile: 'a',
      endpoint: 'e',
      scenario: 'failure',
      system: 's',
      logId: 'lg_1',
      traceId: 't',
      key: 'k',
      kind: 'unmatched',
      text: 'hi',
    })
  })

  it('sends is:error as errorsOnly and a namespaced key with its namespace', () => {
    expect(Object.fromEntries(logSearchApiParams(parseLogSearch('is:error order-id:ord-1', ['order-id'])))).toEqual({
      errorsOnly: '1',
      key: 'ord-1',
      namespace: 'order-id',
    })
  })
})

describe('withLogSearchFilter', () => {
  it('sets or replaces one filter, keeping the rest and the free text', () => {
    expect(withLogSearchFilter('guest status:4xx', 'profile', 'b')).toBe('status:4xx profile:b guest')
    expect(withLogSearchFilter('status:4xx profile:b', 'status', '5xx')).toBe('status:5xx profile:b')
    expect(withLogSearchFilter('order-id:ord-42 x', 'profile', 'a', ['order-id'])).toBe('profile:a order-id:ord-42 x')
  })

  it('removes a filter given no value, and quotes values with spaces', () => {
    expect(withLogSearchFilter('status:4xx profile:b', 'status', undefined)).toBe('profile:b')
    expect(withLogSearchFilter('', 'profile', 'customer 123')).toBe('profile:"customer 123"')
  })
})

describe('invalidLogFilters', () => {
  it('flags a status or is: value that can never match', () => {
    expect(invalidLogFilters(parseLogSearch('status:2x is:error'))).toEqual([])
    expect(invalidLogFilters(parseLogSearch('status:abc is:nope'))).toHaveLength(2)
  })
})

describe('logsHref', () => {
  it('puts the search in q, and drops it when blank', () => {
    expect(logsHref(' status:4xx ')).toBe('/ui/logs?q=status%3A4xx')
    expect(logsHref('  ')).toBe('/ui/logs')
  })
})
