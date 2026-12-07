import { findEndpointBySlug } from '../../../lib/catalog/find'
import { ControlApiError } from '../../../lib/control-api/errors'
import {
  clearGlobalMockScenario,
  getDb,
  listGlobalMockScenarios,
  upsertGlobalMockScenario,
  type GlobalMockScenario,
} from '../../../lib/profiles/store'
import { getRuntime } from '../../../lib/runtime'
import { isGlobalEndpoint, isScenarioDeclared } from '../../../lib/scenarios'

export async function listGlobalMocks(): Promise<GlobalMockScenario[]> {
  return listGlobalMockScenarios(await getDb())
}

export async function setGlobalMock(
  system: string,
  endpoint: string,
  scenario: unknown,
): Promise<{ system: string; endpoint: string; scenario: string }> {
  const found = requireGlobalEndpoint(system, endpoint)
  if (typeof scenario !== 'string' || scenario === '') {
    throw new ControlApiError('scenario is required', 'scenario_required')
  }
  if (!isScenarioDeclared(found.endpoint, scenario)) {
    throw new ControlApiError(`scenario "${scenario}" is not declared`, 'scenario_not_declared')
  }
  await upsertGlobalMockScenario(await getDb(), { system, endpoint, scenario })
  return { system, endpoint, scenario }
}

export function requireGlobalEndpoint(system: string, endpoint: string) {
  const found = findEndpointBySlug(getRuntime().catalog, system, endpoint)
  if (!found) throw new ControlApiError(`unknown endpoint ${system}/${endpoint}`, 'unknown_endpoint')
  if (!isGlobalEndpoint(found.endpoint)) {
    throw new ControlApiError(`endpoint "${endpoint}" is not a global mock`, 'endpoint_not_global')
  }
  return found
}

export async function clearGlobalMock(system: string, endpoint: string): Promise<void> {
  if (!findEndpointBySlug(getRuntime().catalog, system, endpoint)) {
    throw new ControlApiError(`unknown endpoint ${system}/${endpoint}`, 'unknown_endpoint')
  }
  await clearGlobalMockScenario(await getDb(), system, endpoint)
}
