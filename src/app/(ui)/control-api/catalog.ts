import { findEndpointBySlug } from '../../../lib/catalog/find'
import type { Catalog } from '../../../lib/catalog/types'
import { ControlApiError } from '../../../lib/control-api/errors'
import { getRuntime } from '../../../lib/runtime'
import { buildScenarioView, type ScenarioView } from '../catalog/scenario-view'

export type CatalogView = ReturnType<typeof toCatalogView>

export interface CatalogFilter {
  system?: string
  endpoint?: string
}

export function catalogView(filter: CatalogFilter = {}): CatalogView {
  const view = toCatalogView(getRuntime().catalog)
  if (filter.system === undefined && filter.endpoint === undefined) return view
  return {
    systems: view.systems
      .filter((system) => filter.system === undefined || system.slug === filter.system)
      .map((system) => ({
        ...system,
        endpoints: system.endpoints.filter(
          (endpoint) => filter.endpoint === undefined || endpoint.slug === filter.endpoint,
        ),
      }))
      .filter((system) => filter.endpoint === undefined || system.endpoints.length > 0),
  }
}

// `real` is implicit (no file) and dangling pins aren't declared, so both are
// `unknown_scenario` here.
export async function scenarioView(system: string, endpoint: string, slug: string): Promise<ScenarioView> {
  const { catalog, catalogDir } = getRuntime()
  const found = findEndpointBySlug(catalog, system, endpoint)
  if (!found) throw new ControlApiError(`unknown endpoint ${system}/${endpoint}`, 'unknown_endpoint')
  if (!Object.hasOwn(found.endpoint.scenarios, slug)) {
    throw new ControlApiError(`unknown scenario "${slug}"`, 'unknown_scenario')
  }
  return buildScenarioView(found.system, found.endpoint, slug, catalogDir)
}

function toCatalogView(catalog: Catalog) {
  return {
    systems: catalog.systems.map((system) => ({
      slug: system.slug,
      displayName: system.displayName,
      baseUrlEnv: system.baseUrlEnv,
      port: system.port,
      ...(system.clientCertEnv !== undefined && { clientCertEnv: system.clientCertEnv }),
      ...(system.clientKeyEnv !== undefined && { clientKeyEnv: system.clientKeyEnv }),
      endpoints: system.endpoints.map((endpoint) => ({
        slug: endpoint.slug,
        displayName: endpoint.displayName,
        method: endpoint.method,
        path: endpoint.path,
        mockType: endpoint.mockType ?? 'profiled',
        // Both are catalog-authored and optional: present only on endpoints whose
        // _endpoint.json declares them, omitted (not null) otherwise — mirrors
        // EndpointDef exactly, no reformatting of the selector strings.
        ...(endpoint.profileIdSelector !== undefined && {
          profileIdSelector: endpoint.profileIdSelector,
        }),
        ...(endpoint.captureProfileKeys !== undefined && {
          captureProfileKeys: endpoint.captureProfileKeys,
        }),
        resolverScenarios: endpoint.resolverScenarios,
        // The runtime-control API contract exposes scenarios as slug → displayName
        // strings; the internal `summary` is surfaced only in the catalog UI.
        scenarios: Object.fromEntries(
          Object.entries(endpoint.scenarios).map(([slug, meta]) => [slug, meta.displayName]),
        ),
      })),
    })),
  }
}
