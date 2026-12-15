import { describe, expect, it } from 'vitest'
import {
  bulkSaveMessage,
  parseBulkSaveResult,
  parseExistingProfilePolicy,
  parseProfileIdList,
  planBulkSave,
} from '../../src/lib/profiles/bulk-ids'

describe('parseProfileIdList', () => {
  it('splits on newlines, commas, semicolons, tabs and spaces', () => {
    expect(parseProfileIdList('a\nb, c;d\te  f\r\ng').ids).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g'])
  })

  it('drops repeats, keeping first-entry order, and counts them', () => {
    expect(parseProfileIdList('b\na\nb\nb')).toEqual({ ids: ['b', 'a'], duplicates: 2 })
  })

  it('returns nothing for blank input', () => {
    expect(parseProfileIdList(' \n,, ')).toEqual({ ids: [], duplicates: 0 })
  })
})

describe('parseExistingProfilePolicy', () => {
  it('overwrites only when asked to', () => {
    expect(parseExistingProfilePolicy('overwrite')).toBe('overwrite')
    expect(parseExistingProfilePolicy('skip')).toBe('skip')
    expect(parseExistingProfilePolicy(null)).toBe('skip')
    expect(parseExistingProfilePolicy('anything')).toBe('skip')
  })
})

describe('planBulkSave', () => {
  const existing = new Set(['b', 'd'])

  it('skips existing IDs', () => {
    expect(planBulkSave(['a', 'b', 'c', 'd'], existing, 'skip')).toEqual({
      save: ['a', 'c'],
      created: ['a', 'c'],
      overwritten: [],
      skipped: ['b', 'd'],
    })
  })

  it('overwrites existing IDs, keeping entry order', () => {
    expect(planBulkSave(['a', 'b', 'c', 'd'], existing, 'overwrite')).toEqual({
      save: ['a', 'b', 'c', 'd'],
      created: ['a', 'c'],
      overwritten: ['b', 'd'],
      skipped: [],
    })
  })
})

describe('parseBulkSaveResult', () => {
  it('reads the counts and batch stamp from the query string', () => {
    expect(parseBulkSaveResult({ created: '3', overwritten: '1', skipped: '0', at: '1700' })).toEqual({
      created: 3,
      overwritten: 1,
      skipped: 0,
      at: 1700,
    })
  })

  it('ignores a missing or malformed field', () => {
    expect(parseBulkSaveResult({})).toBeNull()
    expect(parseBulkSaveResult({ created: '3', overwritten: '1', skipped: '0' })).toBeNull()
    expect(parseBulkSaveResult({ created: '-1', overwritten: '0', skipped: '0', at: '1' })).toBeNull()
    expect(parseBulkSaveResult({ created: ['1', '2'], overwritten: '0', skipped: '0', at: '1' })).toBeNull()
  })
})

describe('bulkSaveMessage', () => {
  it('names only the outcomes that happened', () => {
    expect(bulkSaveMessage({ created: 1, overwritten: 0, skipped: 0, at: 0 })).toBe('Created 1 profile.')
    expect(bulkSaveMessage({ created: 10, overwritten: 0, skipped: 2, at: 0 })).toBe(
      'Created 10 profiles. Skipped 2 that already existed.',
    )
    expect(bulkSaveMessage({ created: 0, overwritten: 3, skipped: 0, at: 0 })).toBe(
      'Overwrote 3 profiles.',
    )
  })
})
