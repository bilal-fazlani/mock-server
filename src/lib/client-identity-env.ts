import type { SystemDef } from './catalog/types'

// Kept apart from client-identity.ts, which imports node:crypto to check the
// PEMs: scenarios.ts needs only this name check, and scenarios.ts is part of the
// client bundle. client-identity.ts re-exports it for server-side callers.

/** Names (never values) of the system's client certificate env vars that aren't set. */
export function unsetClientIdentityEnv(
  system: SystemDef,
  env: Record<string, string | undefined>,
): string[] {
  return [system.clientCertEnv, system.clientKeyEnv].filter(
    (name): name is string => name !== undefined && !env[name],
  )
}
