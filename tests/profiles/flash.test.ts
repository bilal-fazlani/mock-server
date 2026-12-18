import { describe, expect, it } from 'vitest'
import {
  parseProfileFlash,
  profileFlashMessage,
  serializeProfileFlash,
  type ProfileFlash,
} from '../../src/lib/profiles/flash'

const bulk = (fields: Partial<Extract<ProfileFlash, { kind: 'bulk' }>>): ProfileFlash => ({
  kind: 'bulk',
  at: 1,
  created: 0,
  overwritten: 0,
  skipped: [],
  skippedCount: 0,
  ...fields,
})

describe('profile flash', () => {
  it('round-trips every kind through the cookie value', () => {
    const flashes: ProfileFlash[] = [
      { kind: 'saved', at: 5, profileId: 'customer-123', created: true },
      { kind: 'deleted', at: 6, profileId: 'customer-123' },
      { kind: 'deleted', at: 6, profileId: 'customer-123', modifiedAt: 4 },
      bulk({ created: 2, overwritten: 1, skipped: ['a'], skippedCount: 1 }),
    ]
    for (const flash of flashes) {
      expect(parseProfileFlash(serializeProfileFlash(flash))).toEqual(flash)
    }
  })

  it('drops a tampered filing time but still reports the delete', () => {
    expect(parseProfileFlash('{"kind":"deleted","at":1,"profileId":"c1","modifiedAt":"x"}')).toEqual({
      kind: 'deleted',
      at: 1,
      profileId: 'c1',
    })
  })

  it('keeps at most five skipped IDs in the cookie', () => {
    const value = serializeProfileFlash(bulk({ skipped: ['a', 'b', 'c', 'd', 'e', 'f'], skippedCount: 6 }))
    expect(parseProfileFlash(value)).toMatchObject({ skipped: ['a', 'b', 'c', 'd', 'e'], skippedCount: 6 })
  })

  it('ignores a missing, malformed or tampered cookie', () => {
    for (const raw of [
      undefined,
      '',
      'not json',
      '"text"',
      '{"kind":"saved","at":1,"profileId":"c1"}',
      '{"kind":"bulk","at":-1,"created":0,"overwritten":0,"skipped":[],"skippedCount":0}',
      '{"kind":"bulk","at":1,"created":0,"overwritten":0,"skipped":[1],"skippedCount":1}',
      '{"kind":"other","at":1}',
    ]) {
      expect(parseProfileFlash(raw)).toBeNull()
    }
  })

  it('words a single save, a delete and a bulk save', () => {
    expect(profileFlashMessage({ kind: 'saved', at: 1, profileId: 'c1', created: true })).toBe('Created c1.')
    expect(profileFlashMessage({ kind: 'saved', at: 1, profileId: 'c1', created: false })).toBe('Saved c1.')
    expect(profileFlashMessage({ kind: 'deleted', at: 1, profileId: 'c1' })).toBe('Deleted c1.')
    expect(profileFlashMessage(bulk({ created: 1 }))).toBe('Created 1 profile.')
    expect(profileFlashMessage(bulk({ created: 10, overwritten: 2 }))).toBe(
      'Created 10 profiles. Overwrote 2 that already existed.',
    )
    expect(profileFlashMessage(bulk({ overwritten: 3 }))).toBe('Overwrote 3 profiles.')
  })

  it('names skipped IDs, summarising past five', () => {
    expect(profileFlashMessage(bulk({ created: 10, skipped: ['c2', 'c7'], skippedCount: 2 }))).toBe(
      'Created 10 profiles. Skipped 2 that already existed: c2, c7.',
    )
    expect(
      profileFlashMessage(bulk({ created: 1, skipped: ['a', 'b', 'c', 'd', 'e'], skippedCount: 8 })),
    ).toBe('Created 1 profile. Skipped 8 that already existed: a, b, c, d, e and 3 more.')
  })
})
