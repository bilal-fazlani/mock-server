import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server'
import { parseBindAddress } from '../../../lib/bind-address'
import { createMockServerMcp } from './server'

export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => createMockServerMcp())

function isLoopback(address: string): boolean {
  return address.startsWith('127.') || address === '::1'
}

async function handle(request: Request): Promise<Response> {
  // Host is only pinned when listening on loopback: on 0.0.0.0 callers reach the
  // server under container and service hostnames that no allowlist can know.
  if (isLoopback(parseBindAddress(process.env.BIND_ADDRESS))) {
    const badHost = hostHeaderValidationResponse(request, localhostAllowedHostnames())
    if (badHost) return badHost
  }
  return originValidationResponse(request, localhostAllowedOrigins()) ?? handler.fetch(request)
}

export const GET = handle
export const POST = handle
export const DELETE = handle
