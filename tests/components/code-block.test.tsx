import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CodeBlock, CodeBlockLoading } from '../../src/app/components/ui/code-block'
import { splitPlaceholders } from '../../src/app/components/ui/code-placeholders'

const code = '{\n  "customerId": "{{$.customerId}}"\n}'

// Walks the element tree a component returns (no DOM in this suite) for the
// first element carrying a `code` prop: the copy button.
function findCopyTarget(node: React.ReactNode): string | undefined {
  if (!React.isValidElement(node)) return undefined
  const props = node.props as { code?: string; children?: React.ReactNode }
  if (typeof node.type === 'function' && node.type.name === 'CopyCodeButton') return props.code
  for (const child of React.Children.toArray(props.children)) {
    const found = findCopyTarget(child)
    if (found !== undefined) return found
  }
  return undefined
}

describe('splitPlaceholders', () => {
  it('keeps every character and marks each {{…}}', () => {
    const parts = splitPlaceholders('a {{x}} b {{now:YYYY}}')
    expect(parts.map((p) => p.text).join('')).toBe('a {{x}} b {{now:YYYY}}')
    expect(parts.filter((p) => p.placeholder).map((p) => p.text)).toEqual(['{{x}}', '{{now:YYYY}}'])
  })
})

describe('CodeBlock', () => {
  it('names a file block and offers to copy it', () => {
    const html = renderToStaticMarkup(<CodeBlock code={code} fileName="default.json" />)
    expect(html).toContain('default.json')
    expect(html).toContain('aria-label="Copy default.json"')
  })

  it('copies the original text, placeholders and all', () => {
    const tree = CodeBlock({ code, html: '<pre><code>highlighted</code></pre>', fileName: 'default.json' })
    expect(findCopyTarget(tree)).toBe(code)
  })

  it('has no header and no copy button without a file name', () => {
    const html = renderToStaticMarkup(<CodeBlock code={code} />)
    expect(html).not.toContain('data-slot="code-block-head"')
    expect(html).not.toContain('<button')
  })

  it('shows plain code with its placeholders marked when there is no highlighted markup', () => {
    const html = renderToStaticMarkup(<CodeBlock code={code} />)
    expect(html).toMatch(/<span data-placeholder=""[^>]*>\{\{\$\.customerId\}\}<\/span>/)
  })

  it('renders the highlighted markup it is given', () => {
    const html = renderToStaticMarkup(<CodeBlock code={code} html={'<pre class="shiki"><code>MARK</code></pre>'} />)
    expect(html).toContain('MARK')
  })
})

describe('CodeBlockLoading', () => {
  it('is a labelled status with nothing typed on it yet', () => {
    const html = renderToStaticMarkup(<CodeBlockLoading label="Loading response" lines={4} fileName="dynamic.mjs" />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-label="Loading response"')
    expect(html).toContain('data-state="loading"')
    expect(html).toContain('dynamic.mjs')
    expect(html).not.toContain('<button')
    expect(html).toMatch(/<pre>\.\n\.\n\.\n\.<\/pre>/)
  })
})
