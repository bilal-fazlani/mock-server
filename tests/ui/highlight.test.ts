import { describe, expect, it } from 'vitest'
import { highlight } from '../../src/app/(ui)/highlight'

// The token variable on the span holding `token`. Shiki keeps a token's
// leading indentation inside its span, so allow it.
async function colourOf(code: string, lang: 'json' | 'javascript', token: string): Promise<string> {
  const html = await highlight(code, lang)
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const span = html.match(new RegExp(`<span[^>]*style="color:var\\(--([a-z-]+)\\)[^"]*"[^>]*>\\s*${escaped}\\s*</span>`))
  if (!span) throw new Error(`no span for ${token} in ${lang}: ${html}`)
  return span[1]
}

const json = '{\n  "on": true,\n  "none": null,\n  "count": 3.5,\n  "name": "ada"\n}'

describe('highlight', () => {
  it('colours json keys link and numbers red', async () => {
    expect(await colourOf(json, 'json', '"count"')).toBe('link')
    expect(await colourOf(json, 'json', '3.5')).toBe('red')
  })

  it('leaves json strings, literals and punctuation in ink', async () => {
    expect(await colourOf(json, 'json', '"ada"')).toBe('ink')
    expect(await colourOf(json, 'json', '{')).toBe('ink')
    const html = await highlight(json, 'json')
    expect(html).toMatch(/style="color:var\(--ink\)">: true,/)
  })

  it('colours only comments in other code', async () => {
    const code = '// say hello\nconst greeting = "hi" /* inline */\nexport default () => 42'
    expect(await colourOf(code, 'javascript', '// say hello')).toBe('ink-muted')
    expect(await colourOf(code, 'javascript', '/* inline */')).toBe('ink-muted')
    const colours = new Set([...(await highlight(code, 'javascript')).matchAll(/(?<!-)color:var\(--([a-z-]+)\)/g)].map((m) => m[1]))
    expect([...colours].sort()).toEqual(['ink', 'ink-muted'])
  })

  it('uses token variables, so one rendering serves both themes', async () => {
    const html = await highlight(json, 'json')
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(html).not.toContain('--shiki-')
  })

  it('marks {{…}} placeholders on manila, keeping the text around them', async () => {
    const html = await highlight('{\n  "id": "{{$.customerId}}-x",\n  "at": "{{now-37d:YYYY-MM-DD}}"\n}', 'json')
    const marked = [...html.matchAll(/<span data-placeholder=""[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])
    expect(marked).toEqual(['{{$.customerId}}', '{{now-37d:YYYY-MM-DD}}'])
    expect(html).toMatch(/data-placeholder=""[^>]*style="color:var\(--tab-ink\);background-color:var\(--manila\)"/)
    expect(html.replace(/<[^>]+>/g, '')).toContain('"{{$.customerId}}-x"')
  })

  it('escapes code so it cannot inject markup', async () => {
    const html = await highlight('{ "note": "<script>{{x}}</script>" }', 'json')
    expect(html).not.toContain('<script>')
  })
})
