import type { Catalog } from '../../../lib/catalog/types'

/** What log rows need from the catalog to show names instead of slugs. */
export interface LogLabels {
  systemLabels: Record<string, string>
  systemPorts: Record<string, number>
  /** Keyed `system/endpoint`: endpoint slugs are only unique within a system. */
  endpointLabels: Record<string, string>
  /** Each endpoint's method and path, keyed like `endpointLabels`. */
  endpointRoutes: Record<string, { method: string; path: string }>
  /** `system/endpoint/scenario` keys of scenarios a resolver serves. */
  resolverScenarios: string[]
  scenarioLabels: Record<string, string>
  captureSelectorLabels: Record<string, string>
  /** Profile-key namespaces the catalog captures, searchable as `namespace:key`. */
  keyNamespaces: string[]
}

export function logLabels(catalog: Catalog): LogLabels {
  const endpoints = catalog.systems.flatMap((system) =>
    system.endpoints.map((endpoint) => ({ system, endpoint })),
  )
  return {
    systemLabels: Object.fromEntries(catalog.systems.map((s) => [s.slug, s.displayName])),
    systemPorts: Object.fromEntries(catalog.systems.map((s) => [s.slug, s.port])),
    endpointLabels: Object.fromEntries(
      endpoints.map(({ system, endpoint }) => [`${system.slug}/${endpoint.slug}`, endpoint.displayName]),
    ),
    endpointRoutes: Object.fromEntries(
      endpoints.map(({ system, endpoint }) => [
        `${system.slug}/${endpoint.slug}`,
        { method: endpoint.method, path: endpoint.path },
      ]),
    ),
    resolverScenarios: endpoints.flatMap(({ system, endpoint }) =>
      endpoint.resolverScenarios.map((slug) => `${system.slug}/${endpoint.slug}/${slug}`),
    ),
    scenarioLabels: Object.fromEntries(
      endpoints.flatMap(({ system, endpoint }) =>
        Object.entries(endpoint.scenarios).map(([scenario, meta]) => [
          `${system.slug}/${endpoint.slug}/${scenario}`,
          meta.displayName,
        ]),
      ),
    ),
    captureSelectorLabels: Object.fromEntries(
      endpoints.flatMap(({ system, endpoint }) =>
        (endpoint.captureProfileKeys ?? []).map((capture) => [
          `${system.slug}/${endpoint.slug}/${capture.namespace}`,
          capture.keySelector,
        ]),
      ),
    ),
    keyNamespaces: [
      ...new Set(
        endpoints.flatMap(({ endpoint }) => (endpoint.captureProfileKeys ?? []).map((c) => c.namespace)),
      ),
    ].sort(),
  }
}
