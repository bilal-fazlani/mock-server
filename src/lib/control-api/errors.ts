/**
 * Every /api/* error response shares one JSON envelope:
 * `{ "error": "<message>", "code": "<code>" }`. `error` is a human-readable
 * message and may change wording between releases; `code` is the stable,
 * machine-readable identifier a caller can safely match on. Both are
 * documented in the OpenAPI spec (openapi.json) and the API guide.
 *
 * `GET /api/health`'s `503` is the one exception — it keeps the health
 * body shape and adds a bare `error` field, not this envelope — so it builds
 * its response directly rather than through this helper.
 *
 * Naming rule for new codes, verified to hold for all ten below:
 * `unknown_*` is a 404 from looking up a URL path segment (system, endpoint,
 * scenario slug) against the catalog; `*_not_found` is a 404 from looking up
 * an opaque store ID (profileId, logId) against Mongo. Every code maps to
 * exactly one HTTP status — never reuse one across two.
 */
export type ControlApiErrorCode =
  | 'invalid_json'
  | 'unknown_endpoint'
  | 'unknown_scenario'
  | 'endpoint_not_global'
  | 'scenario_required'
  | 'scenario_not_declared'
  | 'invalid_scenario_selection'
  | 'invalid_ttl'
  | 'profile_not_found'
  | 'log_not_found'

/** Builds the `{ error, code }` JSON response for a /api/* error path. */
export function errorResponse(
  message: string,
  code: ControlApiErrorCode,
  status: number,
): Response {
  return Response.json({ error: message, code }, { status })
}

const STATUS_BY_CODE: Record<ControlApiErrorCode, number> = {
  invalid_json: 400,
  unknown_endpoint: 404,
  unknown_scenario: 404,
  endpoint_not_global: 400,
  scenario_required: 400,
  scenario_not_declared: 400,
  invalid_scenario_selection: 400,
  invalid_ttl: 400,
  profile_not_found: 404,
  log_not_found: 404,
}

/**
 * A control-plane failure raised by the shared operations behind both the
 * REST routes and the MCP tools, so the two surfaces reject the same inputs
 * with the same code.
 */
export class ControlApiError extends Error {
  readonly code: ControlApiErrorCode
  constructor(message: string, code: ControlApiErrorCode) {
    super(message)
    this.name = 'ControlApiError'
    this.code = code
  }
  get status(): number {
    return STATUS_BY_CODE[this.code]
  }
}

/** Runs a route body, turning a thrown {@link ControlApiError} into its `{ error, code }` response. */
export async function withControlApiErrors(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run()
  } catch (err) {
    if (err instanceof ControlApiError) return errorResponse(err.message, err.code, err.status)
    throw err
  }
}
