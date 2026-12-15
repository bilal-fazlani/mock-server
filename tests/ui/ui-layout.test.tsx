import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UiLayout from '../../src/app/ui/layout'

function renderLayout() {
  return renderToStaticMarkup(
    <UiLayout>
      <main />
    </UiLayout>,
  )
}

describe('UiLayout', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('links to the environment page from the app nav', () => {
    const html = renderToStaticMarkup(
      <UiLayout>
        <main />
      </UiLayout>,
    )

    expect(html).toContain('href="/ui/environment"')
    expect(html).toContain('Environment')
  })

  it('shows MOCK_ENVIRONMENT_NAME as a header badge', () => {
    vi.stubEnv('MOCK_ENVIRONMENT_NAME', 'staging <eu>')

    const html = renderLayout()

    expect(html).toContain('staging &lt;eu&gt;')
    expect(html).toContain('title="Environment name (MOCK_ENVIRONMENT_NAME)"')
  })

  it('shows no badge when MOCK_ENVIRONMENT_NAME is unset or blank', () => {
    vi.stubEnv('MOCK_ENVIRONMENT_NAME', '  ')

    expect(renderLayout()).not.toContain('MOCK_ENVIRONMENT_NAME')
  })
})
