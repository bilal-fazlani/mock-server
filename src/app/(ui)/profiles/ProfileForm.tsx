import type { Catalog } from '../../../lib/catalog/types'
import { renderableStaleEndpoints, staleScenarios } from '../../../lib/profiles/stale'
import type { MockProfile } from '../../../lib/profiles/store'
import { implicitScenario, isProfiledEndpoint, scenariosWithPassthrough } from '../../../lib/scenarios'
import { EndpointBlock } from '../../components/EndpointBlock'
import { Divider } from '../../components/ui/divider'
import { resetDynamicHistoryAction, resetScenarioProgressAction, saveProfile } from './actions'
import { ProfileIdentityCard } from './ProfileIdentityCard'
import { ScenarioConfig } from './ScenarioConfig'
import { endpointBlockId } from './stale-ids'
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
  const endpointNames = Object.fromEntries(
    catalog.systems.flatMap((s) => s.endpoints.map((e) => [e.slug, e.displayName] as const)),
  )
  const gapFallback = implicitScenario(passthroughAsDefault)
  return (
    <>
      <form id={formId} action={saveProfile} className="w-full min-w-0">
        {profile && Object.keys(staleByEndpoint).length > 0 && (
          <StaleSelectionGuard
            formId={formId}
            saveButtonId="profile-save-button"
            staleByEndpoint={staleByEndpoint}
            endpointNames={endpointNames}
          />
        )}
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
          <section key={system.displayName} className="mt-space-6 min-w-0">
            <Divider
              name={system.displayName}
              meta={`:${system.port} · ${endpoints.length} ${endpoints.length === 1 ? 'endpoint' : 'endpoints'}`}
            />
            {endpoints.map((endpoint) => {
              const selected = profile?.endpointScenarios[endpoint.slug]
              const isStale = endpoint.slug in stale
              return (
                <EndpointBlock
                  key={endpoint.slug}
                  id={endpointBlockId(endpoint.slug)}
                  method={endpoint.method}
                  path={endpoint.path}
                  name={endpoint.displayName}
                  schema={Boolean(endpoint.schema)}
                  stale={isStale}
                  className={profile ? 'last:border-b last:pb-space-4' : undefined}
                >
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
                </EndpointBlock>
              )
            })}
          </section>
          )
        })}
      </form>
    </>
  )
}
