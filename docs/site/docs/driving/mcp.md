---
description: "Connect an AI agent to a running mock server over the Model Context Protocol: look up the catalog, flip scenarios, manage profiles, and read request logs."
---

# MCP server

The mock server is also a [Model Context Protocol](https://modelcontextprotocol.io)
server. Connect an AI agent to it, such as Claude Code, an IDE assistant, or any
MCP client, and the agent can drive the running server the way a test does:

- look up the catalog,
- point endpoints at scenarios,
- create and reset profiles,
- read the request log to see why a call got the response it did.

The tools are the [runtime-control API](api.md) under different names. They share
its code, so they accept and reject the same inputs and use the same
[error codes](api.md#error-codes). The MCP server can do nothing the API can't.

!!! warning "Local-dev only"

    Like the API and the dashboard, the MCP endpoint is **unauthenticated**. Any
    agent that can reach the admin port can change what every caller receives.
    See [Who may call it](#who-may-call-it) for what is checked.

## Connecting

The endpoint is `/mcp` on the admin port (`PORT`, default `3000`):

```text
http://localhost:3000/mcp
```

To add it to Claude Code:

```bash
claude mcp add --transport http mock-server http://localhost:3000/mcp
```

For other clients, add an HTTP (Streamable HTTP) server entry with that URL. Many
clients use this shape:

```json
{
  "mcpServers": {
    "mock-server": {
      "type": "http",
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

For a server in Docker Compose, use the service's hostname, for example
`http://mock-server:3000/mcp`.

## Protocol support

The server speaks MCP revision **2026-07-28** and also serves clients on
**2025-era** revisions, which is what most clients ship today. Each request is
answered on its own: there are no sessions, and nothing breaks when the server
restarts between calls.

The tool list is fixed while the server runs. On 2026-07-28 it is sent with a
one-hour public cache hint, so clients can skip asking again.

## Tools

Every tool returns structured JSON with a declared output schema, plus the same
JSON as text for clients that read only text. Read-only tools are marked
`readOnlyHint`, so a client can run them without asking. The others are marked
`destructiveHint` (except `set_global_mock`, which only adds a selection) and
`idempotentHint`, so a client can ask before running them.

### Reading

| Tool | API equivalent | What it returns |
| --- | --- | --- |
| `list_catalog` | `GET /api/catalog` | Systems and endpoints with `mockType`, `profileIdSelector` and declared scenarios. Takes optional `system` and `endpoint` slugs to narrow the result. |
| `preview_scenario` | `GET /api/catalog/{system}/{endpoint}/scenarios/{slug}` | What one scenario serves: the fixture, the resolver's source, or the passthrough URL. Leaves out the highlighted HTML the dashboard uses. |
| `get_profile` | `GET /api/profiles/{profileId}` | The profile, or `profile_not_found`. |
| `list_global_mocks` | `GET /api/global-mocks` | The global endpoints with a scenario set. |
| `search_logs` | `GET /api/logs` | Log **summaries**, newest first, 20 by default. Accepts the API's filters and cursors (`profile`, `endpoint`, `errorsOnly`, `validation`, `logId`, `traceId`, `since`, `before`, `limit`). |
| `get_log` | `GET /api/logs/{logId}` | One full entry with its decision trace. Bodies are cut to `maxBodyChars` (default `4000`). |
| `health` | `GET /api/health` | `status`, `mongo`, `version` and `sha`. |

### Changing state

| Tool | API equivalent | Effect |
| --- | --- | --- |
| `set_global_mock` | `PUT /api/global-mocks/{system}/{endpoint}` | A global endpoint serves `scenario` to every caller. |
| `clear_global_mock` | `DELETE /api/global-mocks/{system}/{endpoint}` | The global endpoint goes back to its default. |
| `put_profile` | `PUT /api/profiles/{profileId}` | Creates or **replaces** a profile. |
| `reset_profile` | `POST /api/profiles/{profileId}/reset` | Restarts sequences and clears resolver history, for one `endpoint` or all. |
| `delete_profile` | `DELETE /api/profiles/{profileId}` | Deletes the profile and everything keyed to it. |

!!! warning "`put_profile` replaces the whole selection map"

    Like `PUT /api/profiles/{profileId}`, an endpoint left out of
    `endpointScenarios` loses its selection. To change one endpoint, read the
    profile with `get_profile` and send the whole map back. The tool's
    description tells the agent this.

### Waiting for a request

`search_logs` takes the API's [long-poll](api.md#awaiting-calls) parameters. With
`minCount`, it waits until that many entries match the filters, then answers with
`matched: true`. If the wait runs out first, it answers `matched: false`.
`waitMs` defaults to `10000` and is capped at `30000`, lower than the API's cap, so
a call stays within client timeouts.

For example, after an agent triggers a call for `customer-123`, it can wait for that
call to arrive:

```json
{ "profile": "customer-123", "endpoint": "hello_world", "minCount": 1, "waitMs": 5000 }
```

### Long bodies

`get_log` cuts each request and response body to `maxBodyChars` characters of
JSON text, so one large payload doesn't fill the agent's context. A cut body
becomes a string, and its payload gains `clippedFromChars` with the full length.
Ask again with a larger `maxBodyChars` to see more.

### Errors

A rejected call comes back as a tool result with `isError: true` and text of the
form `<code>: <message>`, for example `endpoint_not_global: endpoint "hello_world"
is not a global mock`. The codes are the API's [error codes](api.md#error-codes).
Malformed arguments, such as a missing required field, fail validation before the
tool runs.

## Who may call it

The server applies two checks before a request reaches a tool:

- **`Origin`.** A request with no `Origin` header is allowed; agents and other
  non-browser clients don't send one. A request whose `Origin` is a localhost
  address is allowed. Every other origin gets `403`. This stops a web page open in
  your browser from driving the server, including through DNS rebinding.
- **`Host`, on loopback only.** When [`BIND_ADDRESS`](../reference/configuration.md)
  is a loopback address (`127.0.0.1` or `::1`), the `Host` header must name
  localhost too. On the default `0.0.0.0`, `Host` isn't checked, because callers
  reach the server under container and service hostnames.

Neither check is authentication. Don't expose the admin port beyond the machines
and networks you trust.
