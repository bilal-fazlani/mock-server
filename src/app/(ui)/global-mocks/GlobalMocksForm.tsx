import { Fragment } from 'react'
import { Save } from 'lucide-react'
import type { Catalog, EndpointDef, SystemDef } from '../../../lib/catalog/types'
import { resolveClientIdentity, unsetClientIdentityEnv } from '../../../lib/client-identity'
import type { GlobalMockScenario } from '../../../lib/profiles/store'
import {
  implicitScenario,
  isGlobalEndpoint,
  scenarioOptionsWithDangling,
  scenariosWithPassthrough,
} from '../../../lib/scenarios'
import { Page } from '../../components/Page'
import { Button } from '../../components/ui/button'
import { Divider } from '../../components/ui/divider'
import { EmptyState } from '../../components/ui/empty-state'
import { InlineAlert, Note } from '../../components/ui/note'
import { inlineCodeClass } from '../profiles/inline-code'
import { StaleLine } from '../profiles/ScenarioConfig'
import { GlobalScenarioConfig } from './GlobalScenarioConfig'
import { resetGlobalDynamicHistoryAction, saveGlobalMocks } from './actions'

const formId = 'global-mocks-form'

function key(system: string, endpoint: string): string {
  return `${system}/${endpoint}`
}

function globalEndpoints(catalog: Catalog): Array<{ system: SystemDef; endpoint: EndpointDef }> {
  return catalog.systems.flatMap((system) =>
    system.endpoints.filter(isGlobalEndpoint).map((endpoint) => ({ system, endpoint })),
  )
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

function EnvNames({ names }: { names: string[] }) {
  return names.map((name, index) => (
    <Fragment key={name}>
      {index > 0 && ' and '}
      <code className={inlineCodeClass}>{name}</code>
    </Fragment>
  ))
}

export function GlobalMocksForm({
  catalog,
  selections,
  passthroughAsDefault,
  env,
}: {
  catalog: Catalog
  selections: GlobalMockScenario[]
  passthroughAsDefault: boolean
  env: Record<string, string | undefined>
}) {
  const endpoints = globalEndpoints(catalog)
  const endpointKeys = new Set(endpoints.map(({ system, endpoint }) => key(system.slug, endpoint.slug)))
  const selectionMap = new Map(selections.map((s) => [key(s.system, s.endpoint), s]))
  const orphans = selections.filter((s) => !endpointKeys.has(key(s.system, s.endpoint)))
  const implicit = implicitScenario(passthroughAsDefault)
  const lastSystem = endpoints.at(-1)?.system.slug

  return (
    <Page
      tab="Global mocks"
      dock
      title="Global mocks"
      count={endpoints.length > 0 ? count(endpoints.length, 'endpoint') : undefined}
      actions={
        endpoints.length > 0 && (
          <Button type="submit" variant="primary" form={formId}>
            <Save aria-hidden="true" />
            Save global mocks
          </Button>
        )
      }
    >
      {orphans.length > 0 && (
        <Note kind="warning" role="alert">
          {count(orphans.length, 'saved global selection')} no longer{' '}
          {orphans.length === 1 ? 'matches' : 'match'} a global catalog endpoint.
        </Note>
      )}

      {endpoints.length === 0 ? (
        <EmptyState title="No global endpoints defined in the catalog." />
      ) : (
        <form id={formId} action={saveGlobalMocks} className="w-full min-w-0">
          {catalog.systems.map((system) => {
            const systemEndpoints = system.endpoints.filter(isGlobalEndpoint)
            if (systemEndpoints.length === 0) return null
            return (
              <section key={system.slug} className="mt-space-6 min-w-0">
                <Divider
                  name={system.displayName}
                  meta={`:${system.port} · ${count(systemEndpoints.length, 'endpoint')}`}
                />
                {systemEndpoints.map((endpoint) => {
                  const stored = selectionMap.get(key(system.slug, endpoint.slug))?.scenario
                  const offered = scenariosWithPassthrough(endpoint, passthroughAsDefault, system, env)
                  const { options, unavailable } = scenarioOptionsWithDangling(offered, stored)
                  const selected = stored ?? implicit
                  const missingPassthroughBaseUrl = selected === 'real' && !env[system.baseUrlEnv]
                  const missingClientIdentity =
                    selected === 'real' ? unsetClientIdentityEnv(system, env) : []
                  const identity = selected === 'real' ? resolveClientIdentity(system, env) : null
                  const invalidClientIdentity =
                    identity && !identity.ok && identity.code === 'invalid_client_cert'
                      ? identity.message
                      : null
                  return (
                    <GlobalScenarioConfig
                      key={endpoint.slug}
                      system={system.slug}
                      endpointSlug={endpoint.slug}
                      endpointDisplayName={endpoint.displayName}
                      method={endpoint.method}
                      path={endpoint.path}
                      schema={Boolean(endpoint.schema)}
                      fieldName={`scenario:${system.slug}:${endpoint.slug}`}
                      scenarios={options}
                      selected={selected}
                      unavailable={unavailable}
                      className={system.slug === lastSystem ? undefined : 'last:border-b last:pb-space-4'}
                      alerts={
                        <>
                          {unavailable.length > 0 && <StaleLine slugs={unavailable} />}
                          {missingPassthroughBaseUrl && (
                            <InlineAlert>
                              Passthrough is selected, but <EnvNames names={[system.baseUrlEnv]} /> is
                              not set. Requests for this endpoint will return 500 until the base URL is
                              configured.
                            </InlineAlert>
                          )}
                          {missingClientIdentity.length > 0 && (
                            <InlineAlert>
                              Passthrough is selected, but <EnvNames names={missingClientIdentity} />{' '}
                              {missingClientIdentity.length > 1 ? 'are' : 'is'} not set. Requests for
                              this endpoint will return 500 until the client certificate is configured.
                            </InlineAlert>
                          )}
                          {invalidClientIdentity && (
                            <InlineAlert>
                              Passthrough is selected, but the client certificate is unusable:{' '}
                              {invalidClientIdentity}. Requests for this endpoint will return 500 until
                              it is fixed.
                            </InlineAlert>
                          )}
                        </>
                      }
                      resetDynamicAction={resetGlobalDynamicHistoryAction.bind(
                        null,
                        system.slug,
                        endpoint.slug,
                      )}
                    />
                  )
                })}
              </section>
            )
          })}
        </form>
      )}
    </Page>
  )
}
