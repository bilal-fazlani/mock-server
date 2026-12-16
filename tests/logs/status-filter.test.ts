import { describe, expect, it } from 'vitest'
import { parseStatusRange } from '../../src/lib/logs/status-filter'

describe('parseStatusRange', () => {
  it('reads a full code as itself and any shorter prefix as every code under it', () => {
    expect(parseStatusRange('404')).toEqual({ min: 404, max: 405 })
    for (const v of ['2', '2x', '2xx', '2XX']) expect(parseStatusRange(v)).toEqual({ min: 200, max: 300 })
    for (const v of ['20', '20x']) expect(parseStatusRange(v)).toEqual({ min: 200, max: 210 })
  })

  it('rejects anything that is not a status', () => {
    for (const v of ['abc', '6xx', '2xxx', '2x4', '0', '1234', 'x']) expect(parseStatusRange(v)).toBeNull()
  })
})
