import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Catalog } from '../../src/lib/catalog/types'
import { ProfileForm } from '../../src/app/(ui)/profiles/ProfileForm'

const catalog: Catalog = {
  systems: [
    {
      displayName: 'Hello System',
      slug: 'hello-system',
      baseUrlEnv: 'HELLO_SYSTEM_URL',
      port: 4001,
      endpoints: [
        {
          slug: 'hello_world',
          displayName: 'Hello World',
          method: 'POST',
          path: '/hello/world',
          profileIdSelector: '$.customerId',
          scenarios: { default: { displayName: 'Hello success' }, failure: { displayName: 'Hello failure' } },
          resolverScenarios: [],
        },
      ],
    },
  ],
}

function checkedValue(html: string): string | null {
  const match = html.match(/checked="" value="([^"]+)"/)
  return match ? match[1] : null
}

function profileIdInput(html: string): string {
  const match = html.match(/<input[^>]*name="profileId"[^>]*>/)
  if (!match) throw new Error('profileId input not found')
  return match[0]
}

// One scenario chip's markup: from its radio input to the end of the enclosing
// <label>, so per-slug assertions can never leak into a neighbouring chip.
function chipForValue(html: string, value: string): string {
  const start = html.indexOf(`value="${value}"`)
  if (start === -1) throw new Error(`scenario chip ${value} not found`)
  const end = html.indexOf('</label>', start)
  if (end === -1) throw new Error(`chip ${value} is not closed`)
  return html.slice(start, end)
}

describe('ProfileForm', () => {
  it('labels the identity fields, marking only the display name optional', () => {
    const html = renderToStaticMarkup(<ProfileForm catalog={catalog} passthroughAsDefault={false} />)
    expect(html).toMatch(/<label[^>]*for="profileId">Profile ID<\/label>/)
    expect(html).toContain('Business identifier, e.g. customer-123')
    expect(html).toMatch(/<label[^>]*for="displayName">Display name<span[^>]*> \(optional\)<\/span><\/label>/)
    expect(html).toContain('Shown in the profile list and in logs')
    expect(profileIdInput(html)).toContain('aria-describedby="profileId-hint"')
  })

  it('shows a saved profile ID read-only with a copy button beside it', () => {
    const profile = {
      profileId: 'c1',
      endpointScenarios: {},
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={false} />,
    )
    expect(profileIdInput(html)).toContain('readOnly=""')
    expect(profileIdInput(html)).toContain('value="c1"')
    expect(html).toMatch(/<button[^>]*data-size="icon"[^>]*type="button" aria-label="Copy profile ID"/)
  })

  it('allows the save action to live outside the form through a stable form id', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} formId="profile-form" />,
    )
    expect(html).toContain('<form id="profile-form"')
    expect(html).not.toContain('Save profile')
  })

  it("files each system's endpoint blocks under a divider naming its port and endpoint count", () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} />,
    )
    expect(html).toMatch(/data-slot="divider"[^>]*>.*Hello System.*:4001 · 1 endpoint</)
    expect(html.indexOf('data-slot="divider"')).toBeLessThan(html.indexOf('data-slot="endpoint-block"'))
    const block = html.match(/<section [^>]*data-slot="endpoint-block"[^>]*>/)![0]
    expect(block).toContain('id="endpoint-hello_world"')
    expect(block).toContain('min-w-0')
    expect(html).toMatch(/<span class="min-w-0 [^"]*\[overflow-wrap:anywhere\]">\/hello\/world<\/span>/)
  })

  it('allows a new profile to be submitted without a profile ID', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} />,
    )
    expect(profileIdInput(html)).not.toContain('required')
  })

  it('prefills a suggested ID on a new profile and leaves it editable', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} initialProfileId="customer-9" />,
    )
    expect(profileIdInput(html)).toContain('value="customer-9"')
    expect(profileIdInput(html)).not.toContain('readOnly')
  })

  it('shows a profile ID copy button only for an existing profile', () => {
    const profile = {
      profileId: 'c1',
      endpointScenarios: {},
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const existingHtml = renderToStaticMarkup(
      <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={false} />,
    )
    const newHtml = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} />,
    )

    expect(existingHtml).toContain('aria-label="Copy profile ID"')
    expect(existingHtml).toContain('type="button"')
    expect(newHtml).not.toContain('aria-label="Copy profile ID"')
  })

  it('PASSTHROUGH_AS_DEFAULT=false: real is offered last and new profile preselects default', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} />,
    )
    const defaultIdx = html.indexOf('value="default"')
    const realIdx = html.indexOf('value="real"')
    expect(realIdx).toBeGreaterThan(defaultIdx)
    expect(checkedValue(html)).toBe('default')
  })

  it('PASSTHROUGH_AS_DEFAULT=true: real is still offered last, and preselected on a brand-new profile', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={true} />,
    )
    const defaultIdx = html.indexOf('value="default"')
    const realIdx = html.indexOf('value="real"')
    expect(realIdx).toBeGreaterThan(defaultIdx)
    expect(checkedValue(html)).toBe('real')
    expect(html).toMatch(/data-slot="stamp" data-color="red"[^>]*>live</)
  })

  it('PASSTHROUGH_AS_DEFAULT=true: an existing profile gap shows real selected', () => {
    const profile = {
      profileId: 'c1',
      endpointScenarios: {},
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={true} />,
    )
    expect(checkedValue(html)).toBe('real')
  })

  it('lists "default" first among declared scenarios even when the catalog declares it last', () => {
    const reordered: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [
            {
              ...catalog.systems[0].endpoints[0],
              scenarios: { failure: { displayName: 'Hello failure' }, default: { displayName: 'Hello success' } },
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={reordered} passthroughAsDefault={false} />,
    )
    expect(html.indexOf('value="default"')).toBeLessThan(html.indexOf('value="failure"'))
  })

  it("an existing profile's explicit pin wins over any mode default", () => {
    const profile = {
      profileId: 'c1',
      endpointScenarios: { hello_world: 'failure' },
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={true} />,
    )
    expect(checkedValue(html)).toBe('failure')
  })

  it('links each endpoint card to its catalog page', () => {
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} passthroughAsDefault={false} />,
    )
    expect(html).toContain('href="/catalog/hello-system/hello_world"')
    expect(html).toContain('View in catalog')
  })

  it('does not render the profile delete action inside the form', () => {
    const profile = {
      profileId: 'c1',
      endpointScenarios: {},
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={false} />,
    )
    expect(html).not.toContain('Delete profile')
  })

  it('omits global endpoints — a profile never addresses them', () => {
    const mixed: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [
            catalog.systems[0].endpoints[0],
            {
              slug: 'health_check',
              displayName: 'Health Check',
              method: 'GET',
              path: '/health',
              mockType: 'global',
              scenarios: { default: { displayName: 'OK' } },
              resolverScenarios: [],
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={mixed} passthroughAsDefault={false} />,
    )
    expect(html).toContain('/hello/world')
    expect(html).not.toContain('/health')
    expect(html).not.toContain('scenario:health_check')
  })

  it('renders no section for a system whose endpoints are all global', () => {
    const globalOnly: Catalog = {
      systems: [
        {
          displayName: 'Ops System',
          slug: 'ops-system',
          baseUrlEnv: 'OPS_SYSTEM_URL',
          port: 4002,
          endpoints: [
            {
              slug: 'health_check',
              displayName: 'Health Check',
              method: 'GET',
              path: '/health',
              mockType: 'global',
              scenarios: { default: { displayName: 'OK' } },
              resolverScenarios: [],
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={globalOnly} passthroughAsDefault={false} />,
    )
    expect(html).not.toContain('Ops System')
    expect(html).not.toContain('/health')
  })

  it('marks resolver-backed scenarios with a code icon and offers Reset resolver history', () => {
    const resolverCatalog: Catalog = {
      systems: [
        {
          ...catalog.systems[0],
          endpoints: [
            {
              ...catalog.systems[0].endpoints[0],
              scenarios: { default: { displayName: 'Hello success' }, hold: { displayName: 'Hold' }, 'by-amount': { displayName: 'By amount' } },
              resolverScenarios: ['by-amount'],
            },
          ],
        },
      ],
    }
    const profile = {
      profileId: 'c1',
      endpointScenarios: { hello_world: 'by-amount' },
      createdAt: new Date(),
      modifiedAt: new Date(),
    }
    const html = renderToStaticMarkup(
      <ProfileForm catalog={resolverCatalog} profile={profile} passthroughAsDefault={false} />,
    )
    // Exactly one icon — scoped to the single resolver-backed slug, not stamped
    // on every option (guards against `resolverSlugs.length > 0` / a flipped test).
    const badges = html.match(/aria-label="Resolved by code at request time"/g)
    expect(badges).toHaveLength(1)
    // The icon fills the slot on the resolver-backed option ("By amount")…
    const resolverChip = chipForValue(html, 'by-amount')
    expect(resolverChip).toContain('aria-label="Resolved by code at request time"')
    expect(resolverChip).toContain('By amount')
    // …and NOT on the fixture-backed options ("Hello success", "Hold"), which
    // keep their punched hole.
    expect(chipForValue(html, 'default')).not.toContain('aria-label="Resolved by code at request time"')
    expect(chipForValue(html, 'default')).toContain('data-slot="choice-hole"')
    expect(chipForValue(html, 'hold')).not.toContain('aria-label="Resolved by code at request time"')
    expect(chipForValue(html, 'hold')).toContain('data-slot="choice-hole"')
    expect(html).toContain('Reset resolver history')
  })

  describe('a stale selection', () => {
    const staleProfile = (endpointScenarios: Record<string, string | string[]>) => ({
      profileId: 'c1',
      endpointScenarios,
      createdAt: new Date(),
      modifiedAt: new Date(),
    })

    it('puts a warning Note first that counts and names the endpoint and offers to show it', () => {
      const html = renderToStaticMarkup(
        <ProfileForm catalog={catalog} profile={staleProfile({ hello_world: 'premium-tier' })} passthroughAsDefault={false} />,
      )
      const note = html.indexOf('data-slot="note"')
      expect(note).toBeGreaterThan(-1)
      expect(note).toBeLessThan(html.indexOf('name="profileId"'))
      expect(html).toMatch(/<div[^>]*data-kind="warning"[^>]*role="alert"[^>]*id="stale-selection-note"/)
      expect(html).toContain(
        '1 stale selection. <strong class="font-semibold">Hello World</strong> is set to a scenario the catalog no longer has. Pick a new one to save this profile.',
      )
      expect(html).toMatch(/<button[^>]*>Show it<\/button>/)
    })

    it('marks the endpoint with the stale tag and a line naming the gone pick', () => {
      const html = renderToStaticMarkup(
        <ProfileForm catalog={catalog} profile={staleProfile({ hello_world: 'premium-tier' })} passthroughAsDefault={false} />,
      )
      const title = html.slice(html.indexOf('<h3'), html.indexOf('</h3>'))
      expect(title).toMatch(/data-tone="alert"[^>]*>.*stale<\/span>/)
      expect(html).toMatch(/data-slot="inline-alert"[^>]*>.*The saved pick <code[^>]*>premium-tier<\/code> is no longer in the catalog\. Pick a scenario and save\./)
      expect(html).toMatch(/<input type="radio" disabled=""[^>]*checked="" value="premium-tier"/)
    })

    it('draws a stale sequence step as the dashed, struck-through chip', () => {
      const html = renderToStaticMarkup(
        <ProfileForm
          catalog={catalog}
          profile={staleProfile({ hello_world: ['default', 'premium-tier'] })}
          passthroughAsDefault={false}
        />,
      )
      expect(html).toMatch(/<button[^>]*data-stale="true"[^>]*title="No longer in the catalog"[^>]*class="[^"]*border-dashed[^"]*"[^>]*aria-label="Scenario for step 2"/)
      expect(html).toMatch(/<s class="[^"]*font-mono[^"]*">premium-tier<\/s>/)
    })

    it('names every stale endpoint when there are several', () => {
      const twoEndpoints: Catalog = {
        systems: [
          {
            ...catalog.systems[0],
            endpoints: [
              catalog.systems[0].endpoints[0],
              { ...catalog.systems[0].endpoints[0], slug: 'status', displayName: 'Customer Status', path: '/status' },
            ],
          },
        ],
      }
      const html = renderToStaticMarkup(
        <ProfileForm
          catalog={twoEndpoints}
          profile={staleProfile({ hello_world: 'gone', status: 'also-gone' })}
          passthroughAsDefault={false}
        />,
      )
      expect(html).toContain(
        '2 stale selections. <strong class="font-semibold">Hello World</strong> and <strong class="font-semibold">Customer Status</strong> are set to scenarios the catalog no longer has.',
      )
      expect(html).toMatch(/<button[^>]*>Show the first<\/button>/)
    })

    it('shows no Note, tag or line on a profile without stale picks', () => {
      const html = renderToStaticMarkup(
        <ProfileForm catalog={catalog} profile={staleProfile({ hello_world: 'failure' })} passthroughAsDefault={false} />,
      )
      expect(html).not.toContain('stale-selection-note')
      expect(html).not.toContain('data-slot="inline-alert"')
      expect(html).not.toContain('data-stale')
    })
  })
})
