import { describe, expect, it } from 'vitest'
import { profileChanges } from '../../src/lib/profiles/changes'

describe('profileChanges', () => {
  it('lists everything a new profile sets, with nothing before it', () => {
    expect(
      profileChanges(null, { displayName: 'Gold', endpointScenarios: { b: 'failure', a: 'default' }, ttl: '2h' }),
    ).toEqual([
      { field: 'displayName', to: 'Gold' },
      { field: 'scenario', endpoint: 'a', to: 'default' },
      { field: 'scenario', endpoint: 'b', to: 'failure' },
      { field: 'ttl', to: '2h' },
    ])
  })

  it('lists only what differs, including picks removed and sequences reordered', () => {
    const before = {
      displayName: 'Gold',
      endpointScenarios: { a: 'default', b: ['default', 'failure'], gone: 'frozen' },
      ttl: '2h',
    }
    const after = {
      displayName: 'Gold',
      endpointScenarios: { a: 'default', b: ['failure', 'default'] },
      ttl: undefined,
    }
    expect(profileChanges(before, after)).toEqual([
      { field: 'scenario', endpoint: 'b', from: ['default', 'failure'], to: ['failure', 'default'] },
      { field: 'scenario', endpoint: 'gone', from: 'frozen' },
      { field: 'ttl', from: '2h' },
    ])
  })

  it('finds nothing when a save changes nothing', () => {
    const state = { displayName: undefined, endpointScenarios: { a: 'default' }, ttl: undefined }
    expect(profileChanges(state, { ...state })).toEqual([])
  })
})
