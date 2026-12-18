import { codeToHtml, type ShikiTransformer, type ThemedToken, type ThemeRegistration } from 'shiki'
import { splitPlaceholders } from '../components/ui/code-placeholders'

// Colours are token variables, so one rendering serves both themes.
const cardCatalog: ThemeRegistration = {
  name: 'card-catalog',
  type: 'light',
  colors: {
    'editor.foreground': 'var(--ink)',
    'editor.background': 'var(--card)',
  },
  tokenColors: [
    { settings: { foreground: 'var(--ink)', background: 'var(--card)' } },
    {
      scope: ['support.type.property-name.json', 'punctuation.support.type.property-name.json'],
      settings: { foreground: 'var(--link)' },
    },
    { scope: 'constant.numeric.json', settings: { foreground: 'var(--red)' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--ink-muted)' } },
  ],
}

const placeholders: ShikiTransformer = {
  name: 'card-catalog:placeholders',
  tokens(lines) {
    return lines.map((line) =>
      line.flatMap((token): ThemedToken[] => {
        if (!token.content.includes('{{')) return [token]
        let offset = token.offset
        return splitPlaceholders(token.content).map((part) => {
          const piece: ThemedToken = { ...token, content: part.text, offset }
          offset += part.text.length
          if (!part.placeholder) return piece
          return {
            ...piece,
            htmlStyle: { color: 'var(--tab-ink)', 'background-color': 'var(--manila)' },
            htmlAttrs: { 'data-placeholder': '' },
          }
        })
      }),
    )
  },
}

/**
 * Highlights code by the CodeBlock rules: in JSON, keys `link` and numbers
 * `red`; in any language, comments `ink-muted`; everything else `ink`.
 * `{{…}}` placeholders sit on `manila`. Server-side only.
 */
export async function highlight(code: string, lang: 'json' | 'javascript'): Promise<string> {
  return codeToHtml(code, { lang, theme: cardCatalog, transformers: [placeholders] })
}
