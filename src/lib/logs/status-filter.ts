/**
 * A status filter as the half-open range of codes it covers: `404` is one code,
 * and a shorter prefix covers every code that starts with it, written with or
 * without trailing `x`s (`4`, `4x`, `4xx` and `40`, `40x`). `null` when the value
 * isn't a status at all.
 */
export function parseStatusRange(raw: string): { min: number; max: number } | null {
  const match = /^([1-5]\d{0,2})(x*)$/.exec(raw.trim().toLowerCase())
  if (!match || match[1].length + match[2].length > 3) return null
  const scale = 10 ** (3 - match[1].length)
  const prefix = Number(match[1])
  return { min: prefix * scale, max: (prefix + 1) * scale }
}
