import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScenarioContent } from '../../src/app/components/ScenarioContent'
import type { ScenarioView } from '../../src/app/(ui)/catalog/scenario-view'

function text(node: React.ReactElement): string {
  return renderToStaticMarkup(node).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

describe('ScenarioContent', () => {
  it('renders fixture headers as key-value rows and the highlighted body html', () => {
    const view: ScenarioView = {
      slug: 'frozen', displayName: 'Frozen', isDefault: false, kind: 'fixture',
      json: JSON.stringify({ status: 403, headers: { 'x-frozen': 'yes' }, body: {} }),
      html: '<pre class="shiki"><code>{}</code></pre>',
    }
    const html = renderToStaticMarkup(<ScenarioContent scenario={view} />)
    expect(html).toMatch(/<dt[^>]*>x-frozen<\/dt><dd[^>]*>yes<\/dd>/)
    expect(html).toMatch(/data-slot="code-block-head"[^>]*><span[^>]*>frozen\.json<\/span>/)
    expect(html).toContain('shiki')
  })

  it('renders resolver views with the source file note', () => {
    const view: ScenarioView = {
      slug: 'dynamic', displayName: 'dynamic', isDefault: false, kind: 'resolver',
      code: 'export default () => "default"', html: '<pre class="shiki"><code>x</code></pre>',
    }
    const html = renderToStaticMarkup(<ScenarioContent scenario={view} />)
    expect(html).toMatch(/data-slot="code-block-head"[^>]*><span[^>]*>dynamic\.mjs<\/span>/)
  })

  it('renders passthrough views with the base URL setting, and warns when it is unset', () => {
    const view: ScenarioView = {
      slug: 'real', displayName: 'Passthrough', isDefault: false, kind: 'passthrough',
      baseUrlEnv: 'X_URL', url: null,
    }
    expect(text(<ScenarioContent scenario={view} />)).toBe(
      'Forwards each request to the base URL in X_URL . X_URL is not set. Requests will fail.',
    )
    expect(text(<ScenarioContent scenario={{ ...view, url: 'http://up.test' }} />)).not.toContain('not set')
  })

  it('warns about unset client certificate vars on passthrough views', () => {
    const view: ScenarioView = {
      slug: 'real', displayName: 'Passthrough', isDefault: false, kind: 'passthrough',
      baseUrlEnv: 'X_URL', url: 'http://up.test', clientIdentityUnset: ['X_KEY'],
    }
    expect(text(<ScenarioContent scenario={view} />)).toContain('X_KEY is not set. Requests will fail.')
  })
})
