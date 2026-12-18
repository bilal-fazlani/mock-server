const PLACEHOLDER = /\{\{[\s\S]*?\}\}/g

export type CodePart = { text: string; placeholder: boolean }

/** Splits text around its `{{…}}` template placeholders, keeping every character. */
export function splitPlaceholders(text: string): CodePart[] {
  const parts: CodePart[] = []
  let last = 0
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), placeholder: false })
    parts.push({ text: match[0], placeholder: true })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), placeholder: false })
  return parts
}
