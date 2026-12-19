---
description: "Canonical reference for every environment variable that governs app-wide behavior."
---

# Configuration

## App configuration

Environment variables govern app-wide behavior. Values are case-insensitive. This
is the canonical reference for each setting; [Request lifecycle](request-lifecycle.md)
shows how they steer routing. Every variable below is read at startup by a running
server; the two that a *build* reads instead — `APP_VERSION` and `GIT_SHA`, which
name the build the server reports — live in
[Naming your own build](../get-started/install.md#naming-your-own-build).

| Variable | Values | Meaning |
| --- | --- | --- |
| `CATALOG_PATH` | Directory path<br>(default `./catalog`) | Where the catalog tree is loaded from. A relative path resolves against the server's working directory; an absolute path is used as-is. The `npx @bilal-fazlani/mock-server [catalogPath]` CLI argument, when given, overrides this variable. The shipped server exits at startup if the directory does not exist or contains no systems (`npm run dev` logs the error and keeps running). In the Docker image, mount a catalog at `/app/catalog`. |
| `PORT` | Port number<br>(default `3000`) | The admin port: it serves the dashboard (`/`) and the control API (`/api`) only. Each system's mocks are served on the [`port` in its `_system.json`](../building/endpoints.md#system-ports), and no system may use this one — the server exits at startup naming the system. The CLI's `-p` / `--port` flag, when given, overrides this variable. |
| `BIND_ADDRESS` | IPv4 or IPv6 address<br>(default `0.0.0.0`) | The network address the HTTP server listens on. Only an IP literal is accepted — `0.0.0.0` (every IPv4 interface), `127.0.0.1` (loopback only), `::`, `::1`. A hostname such as `localhost` is rejected, and so is any other value: the server exits at startup naming the variable and the bad value, before it listens. The CLI's `--bind` flag, when given, overrides this variable; `--bind` with no address is a usage error. The `HOSTNAME` variable that container platforms set to the container's own name is **never** read for this, so a platform-assigned hostname cannot move the listener. Applies to the admin port and every system port of the image and the CLI; under `npm run dev` it applies to the system ports only. Leave it at the default in a container, where any specific address breaks something — see [Container health checks](../get-started/install.md#container-health-checks). |
| `MOCK_ENVIRONMENT_NAME` | Free text, up to 40 characters<br>(optional) | A name for this deployment — `staging`, `ci`, `dev-alex` — shown as a tab under the version in the [dashboard](../driving/ui.md) header on every page, so people can tell instances apart. Shown as written (surrounding spaces trimmed), not case-folded. Unset or blank shows no tab; a longer value fails at boot naming the variable. |
| `MONGODB_CONNECTION_STRING` | Mongo connection URI<br>(optional) | External MongoDB for profiles, global mock selections, profile key mappings, and request logs. If unset, an in-memory MongoDB starts automatically on first use — data is ephemeral and lost on restart. The published Docker image bakes in a `mongod` binary so this embedded fallback works fully offline. |
| `MONGODB_DB` | Database name<br>(default `mockDB`) | Name of the MongoDB database holding profiles, global mock selections, profile key mappings, and request logs — used whether the connection is an external MongoDB or the embedded in-memory one. |
| `PASSTHROUGH_AS_DEFAULT` | `false` (default)<br>`true` | Controls what an omitted selection means. `false`: `default` is the implicit scenario and is not stored when selected. `true`: `real` is the implicit scenario and is not stored when selected, and the profile editor offers [Switch passthrough to mocks](../driving/ui.md#switch-passthrough-to-mocks). Passthrough itself is always allowed. |
| `UNMOCKED_USERS` | `DEFAULT_MOCK` (default)<br>`ERROR`<br>`REAL` | What happens when a profiled endpoint extracts a profile ID but **no profile exists** for it. `DEFAULT_MOCK`: serve the endpoint's `default` fixture. `ERROR`: loud `404`. `REAL`: proxy to the live upstream — the classic "mock a few curated users, pass everyone else through" setup. |
| `UNMATCHED_ENDPOINTS` | `ERROR` (default)<br>`REAL` | What a system's port does with a request that matches **none of that system's endpoints**. `ERROR`: `404` with `{ "error": "no matching endpoint", "system", "method", "path" }`, logged as `no_match`. `REAL`: forward to the system's `baseUrlEnv` — with `PASSTHROUGH_TIMEOUT_MS`, the system's client certificate, `504` on timeout and `502` naming the variable when it is unset. There is no schema-drift check, since no endpoint matched. Forwarded requests are marked `unmatched_policy` in the [request log](../driving/request-logs.md) and printed at `warn`. Case-insensitive; anything else fails at boot. |
| `PASSTHROUGH_TIMEOUT_MS` | Number of milliseconds<br>(default `30000`) | Timeout for `real` upstream requests. A timeout returns `504`. |
| `MOCK_CONSOLE_LOG_LEVEL` | `info` (default)<br>`warn`<br>`error` | Controls **whether** a console request line is printed. `info` logs every matched or unmatched mock request. `warn` logs warnings and errors. `error` logs only framework/routing/setup failures. See [Console logs](../driving/console-logs.md). |
| `MOCK_LOG_FORMAT` | `text` (default)<br>`json` | Controls **how** console lines are serialized, independent of the level above. `text` prints the human one-liner built for a terminal. `json` prints one ECS-style object per line (`@timestamp`, `log.level`, `message`, `http.*`, `mock.*`) for Kibana or Datadog. See [Console logs](../driving/console-logs.md#json-format). |
| `RESOLVER_HISTORY_LIMIT` | Positive integer<br>(default `10`) | Number of previously-returned scenario slugs kept and passed as `history` to a resolver-backed scenario (`<slug>.mjs`), per slug. See [Code-backed scenario resolvers](../building/dynamic.md). |
| `RESOLVER_HISTORY_TTL_DURATION` | Duration string<br>(default `1d`) | How long a resolver history window survives for a caller that has **no profile** — an ID that resolved from the request under `UNMOCKED_USERS=DEFAULT_MOCK`. Same grammar as `REQUEST_LOG_TTL_DURATION` (`s`, `m`, `h`, `d`). The clock restarts on every call from that ID, and history owned by a real profile or a global-mock selection never expires. See [Code-backed scenario resolvers](../building/dynamic.md#history). |
| `PROFILE_KEY_TTL_DURATION` | Duration string<br>(default `1d`) | How long a captured [profile key mapping](../building/profiles.md#retention-for-callers-with-no-profile) survives when it was captured for a profile ID that has **no profile** — the same unmocked caller as above. Same grammar (`s`, `m`, `h`, `d`). The clock restarts each time that key is captured again; a mapping owned by a real profile never expires, and creating the profile clears the expiry on mappings already captured for it. |
| `PROFILE_API_TTL_DURATION` | Duration string or `off`<br>(default `1d`) | How long a profile created through the [control API](../driving/api.md) lives when its `PUT` names no `ttl`. A whole number of minutes, hours or days (`m`, `h`, `d`) from `1m` to `365d` — unlike its siblings, seconds are not accepted; `off` creates API profiles with no expiry. The clock restarts on every mocked request that resolves to the profile, every API `PUT`, UI save and reset. Each profile stores the `ttl` it was given, so changing this affects only profiles created afterwards. Profiles created in the UI, and profiles that existed before this setting, never expire. See [Profile expiry](../building/profiles.md#profile-expiry). |
| `REQUEST_LOG_TTL_DURATION` | Duration string<br>(default `1d`) | How long request logs are retained before MongoDB expires them. A positive integer with a unit — `s`, `m`, `h`, or `d` (e.g. `30m`, `24h`, `7d`). Changing it migrates the existing TTL index in place on the next start; there is no way to disable expiry. See [Request logs](../driving/request-logs.md). |
| `REQUEST_LOG_REDACT_FIELDS` | Comma-separated names<br>(default: none) | Extra names whose values request logs store as `[REDACTED]`: header names, query and form parameter names, and JSON body keys, each matched whole and case-insensitively (`x-tenant-key,card_number`). Adds to the built-in rule for credential-shaped names; it cannot remove from it. A name containing whitespace fails at boot. See [Redaction](../driving/request-logs.md#redaction). |

!!! note "Embedded MongoDB is ephemeral"

    `MONGODB_CONNECTION_STRING` is optional. Leave it unset for a quick local run
    or a `docker run` with only a catalog mounted — an in-memory `mongod` boots
    on first use and is discarded when the process exits, so profiles, global
    mock selections, mappings, and request logs do **not** survive a restart.
    Set `MONGODB_CONNECTION_STRING` to a real MongoDB instance for anything you
    want to persist.

!!! note "Scope"

    `UNMOCKED_USERS` applies *only* to the profile-lookup miss on profiled
    endpoints. Malformed requests — invalid JSON body, a selector that doesn't
    resolve — are always loud `400`s, in every configuration. Global endpoints do
    not use `UNMOCKED_USERS`.

!!! note "`UNMATCHED_ENDPOINTS` and `UNMOCKED_USERS` combine"

    `UNMATCHED_ENDPOINTS` applies when *no endpoint matched*; `UNMOCKED_USERS`
    applies after one matched but its profile ID has no profile. They are
    independent. `UNMATCHED_ENDPOINTS=REAL` with `UNMOCKED_USERS=REAL` forwards
    everything you haven't mocked explicitly — start a system with no endpoints
    and mock them one at a time, using the request log's `unmatched_policy`
    entries as the list of what to mock next. `ERROR` with `ERROR` is a strict
    suite. There is no `DEFAULT_MOCK` for unmatched requests: with no endpoint,
    there is no `default` scenario to serve.

!!! note "Why `DEFAULT_MOCK` is the default"

    Every endpoint declares a `default` scenario — startup enforces it — so there
    is always something sensible to serve, and a caller with no profile gets it.
    Profiles then stay an additive concept you reach for when you want per-caller
    variation, rather than a prerequisite for any response at all.

    Serving it is not silent. The request logs at `warn` with
    `source=unmocked_policy` and the selector that produced the unmatched ID, and
    the entry's decision trace records `scenarioSource: "unmocked_policy"` — so
    "no profile matched" stays distinguishable from "the profile matched and
    selected `default`" both in the console and after the fact through
    [request logs](../driving/request-logs.md). Set `UNMOCKED_USERS=ERROR` when
    you want an unresolved profile to fail the request instead — for a CI suite
    where an unmatched caller means the test itself is wrong.

!!! warning "Startup and runtime checks"

    `PASSTHROUGH_AS_DEFAULT=true` requires every system's `baseUrlEnv` to be set
    at startup, and — for a system that declares `clientCertEnv` and
    `clientKeyEnv` — a valid PEM client certificate and key in those variables.
    With `PASSTHROUGH_AS_DEFAULT=false`, missing base URLs and client
    certificates are allowed until a request actually resolves to `real`; then
    the mock API returns `500`.

### Upstream variables

Beyond the settings above, each system's `_system.json` names its own variables,
which the server reads at request time:

| Field in `_system.json` | Its variable holds | Shown on `/environment` |
| --- | --- | --- |
| `baseUrlEnv` | The real upstream base URL for `real` passthrough. | Value |
| `clientCertEnv` | The PEM client certificate presented to an upstream that requires mutual TLS. | Set / unset only |
| `clientKeyEnv` | The unencrypted PEM private key for that certificate. | Set / unset only |

See [Upstreams that require mTLS](../building/scenarios.md#upstreams-that-require-mtls).

## Validation rules

[`mock-server validate`](../building/validate.md) (and the server at startup) run
two passes. The first
walks the tree looking for **structural** problems; if it finds any, it stops
there and reports *all of them at once* as a single startup error — nothing else
runs until the tree itself is well-formed:

- Every entry directly under `catalog/` is a directory (a system) or a
  `_functions.mjs` file — anything else is a stray entry.
- Every system directory has a `_system.json` that parses as a JSON object with
  non-empty `displayName` and `baseUrlEnv` strings and an integer `port` from
  `1024` to `65535`. No two systems share a port. `clientCertEnv` and
  `clientKeyEnv` are optional, but come as a pair of non-empty strings: one
  without the other is an error.
- Every entry inside a system directory (other than `_system.json`,
  `_functions.mjs`, and at most one `_spec.yaml` / `_spec.yml` / `_spec.json`
  file — see [Schemas](../building/schemas.md#system-level-_spec-file)) is a
  directory (an endpoint) — anything else is a stray entry. More than one spec
  file in the same system is an error: keep only one.
- Every endpoint directory has an `_endpoint.json` that parses as a JSON object
  with non-empty `displayName`, `method`, and `path` strings. If present,
  `mockType` is `profiled` or `global`; `profileIdSelector` is a non-empty string;
  and `captureProfileKeys` is an array of objects with non-empty `namespace` and
  `keySelector` strings.
- Every entry inside an endpoint directory (other than `_endpoint.json`,
  `_schema.json`, and `_functions.mjs`) is a file named
  `<scenario>.json` (fixture-backed) or `<scenario>.mjs` (resolver-backed), where
  `<scenario>` matches `[a-z0-9][a-z0-9_-]*` — anything else (wrong case, bad
  characters, a sub-directory) is a stray entry.
- Dotfiles anywhere in the tree are silently ignored, not flagged.

Once the tree parses structurally, a second pass checks **semantics** against the
now-known catalog and reports its own list of errors:

- Every `path` is a well-formed template starting with `/`.
- Profiled endpoints must declare `profileIdSelector`; global endpoints must not
  declare `profileIdSelector` or `captureProfileKeys`.
- Every profiled `profileIdSelector` is valid. It may use body/path/query/header,
  a `profileKey` lookup, `bearer`, or `bearer:<claim>`. A body selector follows
  the [body path grammar](../building/profiles.md#body-path-grammar); a malformed
  bracket key — unterminated, empty, or not closed by `]` — is rejected with the
  reason, here and in `keySelector` and fixture placeholders alike. Bearer claim names match
  `[a-zA-Z_][a-zA-Z0-9_-]*`. A `path:` selector, including one nested inside
  `profileKey`, must reference a `{param}` that exists in the template. A
  `header:` selector naming a credential header — `authorization`,
  `proxy-authorization`, `cookie`, or `set-cookie` — is rejected.
- Every `captureProfileKeys` namespace matches `[a-z0-9][a-z0-9_-]*`; every
  `keySelector` is a valid reusable body/path/query/header selector (not Bearer); and
  `captureProfileKeys` is allowed only when a profiled endpoint's
  `profileIdSelector` resolves the profile directly.
- Every scenario slug is backed by exactly one file: `<slug>.json` **XOR**
  `<slug>.mjs` — both existing for the same slug is an error.
- Every endpoint has a `default` scenario, as either `default.json` or
  `default.mjs`, and **must not** have a `real.json` or `real.mjs` — `real` is a
  reserved slug, never a fixture or a resolver.
- Every endpoint has **at least one fixture-backed scenario** — an endpoint
  whose scenarios are all resolvers would leave resolvers nothing to return
  but `"real"`.
- Each fixture (`<slug>.json`) is valid JSON with a numeric `status` and a
  `body` key. Fixtures are loaded into memory as part of this pass.
- Every placeholder inside a fixture parses as a
  [placeholder expression](../building/templating.md#placeholder-expressions):
  the leading stage is a `now` expression — a named format (`iso`, `epoch`,
  `epochMillis`) or a date/time token pattern such as `YYYY-MM-DD`, optionally
  with a relative offset, e.g. `now+3d:iso` — a valid body/path/query/header selector
  (never Bearer, never a credential header), or a function call (a built-in such
  as `uuid`, or a user function); every function name it calls (in pipes or as the
  source) is a built-in or a user function **visible from that
  endpoint's scope** (endpoint → system → catalog). An unknown name — a typo, a
  function defined only in another system, or a syntactic form used as a call
  (bare `now`, piped `| now:iso`, `body:$.x`) — is an error. Any `path:`
  placeholder, including one nested in a call argument, references a declared
  param.
- Every `_functions.mjs` file compiles and evaluates in the
  sandbox. A user function whose name is reserved (`now`, `body`, `path`,
  `query`, `profileKey`, or any built-in — the transforms plus `uuid`), a
  `default` export (a
  placeholder has no name to call it by), a compile error, or a leftover
  `_functions.ts` file (`.ts` authoring was removed — rename to `.mjs`) are
  all errors. Like a broken resolver, a broken `_functions` file is caught
  before deploy by [`mock-server validate`](../building/validate.md).
- No two endpoints of the same system and method have **overlapping** path
  templates (which would make matching ambiguous). Different systems may share
  paths, since each has its own port.
- If an endpoint has a `_schema.json`, it must compile as valid JSON Schema, and
  every scenario fixture's `body` must match its status-matched response schema —
  see [Schemas](../building/schemas.md).
- Every `in: path` parameter a schema declares has a matching `{name}` segment in
  the endpoint's `path`. A declared path parameter with no such segment could
  never be supplied, so every request would fail — see
  [Request parameters](../building/schemas.md#request-parameters).
- `PASSTHROUGH_AS_DEFAULT=true` → every system's `baseUrlEnv` is set, and every
  system that declares `clientCertEnv` / `clientKeyEnv` has both set to a
  matching PEM certificate and unencrypted key. This is the
  one rule that reads the environment rather than the catalog, so it runs at
  startup and under `npm run validate:catalog`, but **not** under
  [`mock-server validate`](../building/validate.md#what-it-deliberately-does-not-check).
- Every scenario resolver (`<slug>.mjs`) compiles and default-exports a
  function. [`mock-server validate`](../building/validate.md) runs this same
  compilation step, so a broken resolver is caught before deploy — see
  [Code-backed scenario resolvers](../building/dynamic.md#compilation-sandboxing-and-timeouts).

Since scenarios are now just the files present on disk, there's no such thing as
an "orphan" fixture anymore — every `<scenario>.json` that structurally belongs in
an endpoint directory automatically *is* a declared scenario.
