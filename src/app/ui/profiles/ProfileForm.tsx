import Link from 'next/link'
import { SquareArrowOutUpRight } from 'lucide-react'
import type { Catalog } from '../../../lib/catalog/types'
import { renderableStaleEndpoints, staleScenarios } from '../../../lib/profiles/stale'
import type { MockProfile } from '../../../lib/profiles/store'
import { implicitScenario, isProfiledEndpoint, scenariosWithPassthrough } from '../../../lib/scenarios'
import { Alert } from '../../components/Alert'
import { MethodBadge } from '../../components/MethodBadge'
import { resetDynamicHistoryAction, resetScenarioProgressAction, saveProfile } from './actions'
import { ProfileIdentityCard } from './ProfileIdentityCard'
import { ScenarioConfig } from './ScenarioConfig'
import { StaleSelectionGuard } from './StaleSelectionGuard'

export function ProfileForm({
  catalog,
  profile,
  passthroughAsDefault,
  scenarioProgress = {},
  formId = 'profile-form',
  env = {},
  initialProfileId,
}: {
  catalog: Catalog
  profile?: MockProfile
  passthroughAsDefault: boolean
  /** Calls served per endpoint against the currently saved sequence. */
  scenarioProgress?: Record<string, number>
  formId?: string
  env?: Record<string, string | undefined>
  /** Prefills a new profile's ID field, still editable. */
  initialProfileId?: string
}) {
  const stale = profile ? staleScenarios(profile, catalog) : {}
  // Only endpoints that still render a control can be resolved by the user, so
  // the Save guard must ignore pins to endpoints the catalog no longer has
  // (those self-heal on save via parseEndpointScenarios).
  const staleByEndpoint = renderableStaleEndpoints(
    Object.fromEntries(Object.entries(stale).map(([name, joined]) => [name, joined.split(', ')])),
    catalog,
  )
  const gapFallback = implicitScenario(passthroughAsDefault)
  return (
    <>
      <form id={formId} action={saveProfile} className="grid w-full min-w-0 gap-5">
        <ProfileIdentityCard
          profileId={profile?.profileId}
          initialProfileId={initialProfileId}
          displayName={profile?.displayName}
        />
        {catalog.systems.map((system) => {
          // Global endpoints are served from the global-mocks store and never
          // consult a profile, so they don't belong in the profile form; a
          // system left with no profiled endpoints renders no section at all.
          const endpoints = system.endpoints.filter(isProfiledEndpoint)
          if (endpoints.length === 0) return null
          return (
          <section key={system.displayName} className="grid min-w-0 gap-3">
            <h2 className="mt-1 text-secondary-foreground">{system.displayName}</h2>
            {endpoints.map((endpoint) => {
              const selected = profile?.endpointScenarios[endpoint.slug]
              const isStale = endpoint.slug in stale
              return (
                <div
                  key={endpoint.slug}
                  className="grid min-w-0 gap-3.5 rounded-lg border border-border bg-card px-5 py-[18px] shadow-sm"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <MethodBadge method={endpoint.method} />
                    <code className="min-w-0 text-secondary-foreground [overflow-wrap:anywhere]">
                      {endpoint.path}
                    </code>
                    <span className="min-w-0 font-[550]">{endpoint.displayName}</span>
                  </div>
                  {isStale && (
                    <Alert>
                      Stale selection &ldquo;{stale[endpoint.slug]}&rdquo; no longer valid — pick a
                      new scenario and save.
                    </Alert>
                  )}
                  <ScenarioConfig
                    system={system.slug}
                    endpointSlug={endpoint.slug}
                    endpointDisplayName={endpoint.displayName}
                    scenarios={scenariosWithPassthrough(endpoint, passthroughAsDefault, system, env)}
                    selection={selected}
                    fallback={gapFallback}
                    servedCount={scenarioProgress[endpoint.slug]}
                    resetAction={
                      profile ? resetScenarioProgressAction.bind(null, endpoint.slug) : undefined
                    }
                    resetDynamicAction={
                      profile ? resetDynamicHistoryAction.bind(null, endpoint.slug) : undefined
                    }
                  />
                  <div className="-mt-1 flex justify-end">
                    <Link
                      href={`/ui/catalog/${system.slug}/${endpoint.slug}`}
                      className="inline-flex items-center gap-1.5 text-[0.78rem] text-muted-foreground hover:text-foreground hover:no-underline"
                    >
                      <SquareArrowOutUpRight className="size-3" aria-hidden="true" />
                      View in catalog
                    </Link>
                  </div>
                </div>
              )
            })}
          </section>
          )
        })}
        {profile && Object.keys(staleByEndpoint).length > 0 && (
          <StaleSelectionGuard
            formId={formId}
            saveButtonId="profile-save-button"
            staleByEndpoint={staleByEndpoint}
          />
        )}
      </form>
    </>
  )
}
