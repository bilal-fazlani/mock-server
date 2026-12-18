import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StatusPill } from '../../src/app/components/StatusPill'

describe('StatusPill', () => {
  it('renders known statuses with reason phrase as an ok tag', () => {
    const html = renderToStaticMarkup(<StatusPill value={200} />)
    expect(html).toContain('HTTP 200 OK')
    expect(html).toContain('data-tone="ok"')
  })
  it('uses the alert tone for 5xx', () => {
    const html = renderToStaticMarkup(<StatusPill value={503} />)
    expect(html).toContain('HTTP 503 Service Unavailable')
    expect(html).toContain('data-tone="alert"')
  })
  it('uses the pick tone for 3xx and neutral outside 2xx-5xx', () => {
    expect(renderToStaticMarkup(<StatusPill value={302} />)).toContain('data-tone="pick"')
    expect(renderToStaticMarkup(<StatusPill value={101} />)).toContain('data-tone="neutral"')
  })
  it('renders unknown numeric statuses without a reason phrase', () => {
    expect(renderToStaticMarkup(<StatusPill value={299} />)).toContain('>HTTP 299<')
  })
  it('renders nothing for null or undefined', () => {
    expect(renderToStaticMarkup(<StatusPill value={undefined} />)).toBe('')
    expect(renderToStaticMarkup(<StatusPill value={null} />)).toBe('')
  })
})
