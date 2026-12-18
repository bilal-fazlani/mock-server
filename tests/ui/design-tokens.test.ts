import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.join(__dirname, '..', '..')
const css = fs.readFileSync(path.join(ROOT, 'src', 'app', 'globals.css'), 'utf8')
const tokens = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'docs', 'design-system', 'tokens.json'), 'utf8'),
)

type ColorToken = { name: string; value: string | { light: string; dark: string } }
type ValueToken = { name: string; value: string }
type TypeStyle = {
  name: string
  fontSize: string
  lineHeight: string
  fontWeight: number
  letterSpacing?: string
}

function block(selector: string): Record<string, string> {
  const match = css.match(new RegExp(`(?:^|\\n)${selector.replace('.', '\\.')} \\{([^}]*)\\}`))
  if (!match) throw new Error(`no ${selector} block in globals.css`)
  const vars: Record<string, string> = {}
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    vars[name] = value.trim()
  }
  return vars
}

const light = block(':root')
const dark = block('.dark')
const themeBlocks = [...css.matchAll(/@theme(?: inline)? \{([^}]*)\}/g)].map((m) => m[1]).join('\n')

const colors: ColorToken[] = tokens.color.tokens
const valueTokens: ValueToken[] = [
  ...tokens.spacing.tokens,
  ...tokens.radius.tokens,
  ...tokens.size.tokens,
]
const typeStyles: TypeStyle[] = tokens.type.groups.flatMap((g: { styles: TypeStyle[] }) => g.styles)

describe('globals.css design tokens', () => {
  it.each(colors.map((t) => [t.name, t] as const))('colour %s matches tokens.json in both themes', (name, t) => {
    const expected = typeof t.value === 'string' ? { light: t.value, dark: t.value } : t.value
    expect(light[name]).toBe(expected.light)
    expect(dark[name]).toBe(expected.dark)
  })

  it.each(valueTokens.map((t) => [t.name, t] as const))('%s matches tokens.json', (name, t) => {
    expect(light[name]).toBe(t.value)
    expect(dark[name]).toBeUndefined()
  })

  it.each(colors.map((t) => t.name))('colour %s is a Tailwind colour', (name) => {
    expect(themeBlocks).toContain(`--color-${name}: var(--${name});`)
  })

  it.each(typeStyles.map((s) => [s.name, s] as const))('type style %s matches tokens.json', (name, s) => {
    expect(themeBlocks).toContain(`--text-${name}: ${s.fontSize};`)
    expect(themeBlocks).toContain(`--text-${name}--line-height: ${s.lineHeight};`)
    expect(themeBlocks).toContain(`--text-${name}--font-weight: ${s.fontWeight};`)
    if (s.letterSpacing) expect(themeBlocks).toContain(`--text-${name}--letter-spacing: ${s.letterSpacing};`)
  })

  it('font stacks follow the families in tokens.json after the loaded face', () => {
    const fallback = (stack: string) => stack.split(',').slice(1).join(',').trim()
    expect(fallback(light['font-sans'])).toBe(fallback(tokens.type.families.sans))
    expect(fallback(light['font-mono'])).toBe(fallback(tokens.type.families.mono))
  })

  it('defines no shadow token', () => {
    expect(css).not.toMatch(/--shadow-card/)
    expect(themeBlocks).toContain('--shadow-*: initial;')
  })
})
