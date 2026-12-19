---
description: "Every received request with its full decision trace, plus querying, trace correlation, and retention."
---

# Request logs

## What is recorded

Every request a [system port](../building/endpoints.md#system-ports) receives —
*including* ones that match no endpoint or fail profile resolution — is written to
a request log against that system, with its full **decision trace**: how the profile was resolved (directly or via a profile key lookup),
which scenario was chosen and why (profile pin, sequence step, implicit default,
global pick, or `UNMOCKED_USERS` policy), captured profile keys, placeholder
resolutions, schema-validation results, any injected [response
delay](../building/fixtures.md#response-delay) (recorded as `trace.delayMs` and
folded into the entry's total `durationMs`), and — for `real` passthrough — the
upstream URL, status, and latency. The one exception: request paths beginning with `/_next/` are ignored by the
request log. Mocked paths sent to the admin port, which answer `404`, are not
recorded either.
Profile saves, sequence progress resets, and resolver history resets appear in
the same stream as admin events. A profile save records what it changed under
`trace.profileChanges`: one entry per changed field, as `field`
(`displayName`, `scenario` or `ttl`), the `endpoint` for a scenario pick, and
`from` / `to`, either absent when the value wasn't set. A save that created the
profile also carries `trace.profileCreated: true`. A save that changes nothing
writes no admin entry, unless it created the profile.

When the resolved scenario slug is resolver-backed, the trace's `scenario`
field is overwritten with the *resolved* slug — the resolver's return value,
not the pinned slug that ran it — and a separate `trace.resolver = { slug,
returned }` field records the pick, e.g. `{ slug: "default", returned:
"hold" }` for a `default.mjs` resolver that routed to `hold`.
`trace.scenarioSource` is **not** overwritten by the resolver; it keeps
reporting the original selection mechanism (`pin`, `sequence`, `implicit`,
`global`, `unmocked_policy`, or `unmatched_policy`), so a log entry reads as "source `implicit`,
scenario `default → hold`" — strictly more informative than
overwriting the selection mechanism would be, and a resolver that returns
`"real"` still shows the upstream URL/status/latency for that call. Without
`trace.resolver`, a resolver-then-real request would be indistinguishable from
a bare `real` pin. See [Code-backed scenario resolvers](../building/dynamic.md)
for the resolver contract.

## Unmatched and forwarded requests

A request that reaches a system's port but matches none of its endpoints is still
logged against that system, with no `endpoint`. What happens to it is set by
[`UNMATCHED_ENDPOINTS`](../reference/configuration.md):

| Setting | Response | Log entry |
| --- | --- | --- |
| `ERROR` (default) | `404` naming the system, method and path | `outcome: error`, `error.code: no_match` |
| `REAL` | The upstream's response, forwarded to the system's `baseUrlEnv` | `trace.scenarioSource: unmatched_policy`, `outcome: passthrough`, and the upstream URL, status and latency under `trace.upstream`. Printed at `warn`. |

Filter the log for `no_match` or `unmatched_policy` to get the list of calls you
have not mocked yet.

### Adopting the mock one endpoint at a time

Start a system with no endpoints, set `UNMATCHED_ENDPOINTS=REAL` and
`UNMOCKED_USERS=REAL`, and point your application at the system's port. Everything
is forwarded to the real upstream. Work through the `unmatched_policy` entries,
adding an endpoint for each call you want to control; everything else keeps
reaching the real system. When the list is empty, or you want a strict suite,
switch both back to `ERROR`.

## Schema validation outcomes

For an endpoint backed by a schema — a `_schema.json` or a system
[`_spec`](../building/schemas.md#system-level-_spec-file) — every request
records what the check concluded, per side, under `trace.validation`:

| State | Means |
| --- | --- |
| `ok` | The side was checked and matched the schema. |
| `failed` | The side did not match, and the request was answered with the corresponding error — `400` for the request, `500` for a generated response. Mocked scenarios only. |
| `drift_warning` | The side did not match on a `real` passthrough. Nothing was blocked or altered; the caller, or the schema, has drifted from what is documented. |
| *absent* | No check ran — the endpoint has no schema, or the request never reached that check. A proxied response whose `content-type` is not JSON, or whose body will not parse, also leaves the response side unchecked. |

`ok` is recorded on the `real` path as well as the mocked one, so **"checked and
passed" is always distinguishable from "never checked"**.

Alongside the flags the trace carries *what* failed: up to **20 issues per
side** under `trace.validation.issues.<side>`, each a `path` and a `message`,
with the true `total` beside them when there were more. Paths are either body
JSONPaths (`$.amount`) or location-prefixed [parameter
paths](../building/schemas.md#request-parameters) (`query/limit`,
`header/x-priority`).

In `/logs` a collapsed row carries one tag for its schema outcome, in its
outcome column: `request invalid` or `response invalid` when a side failed,
`request drift` or `response drift` when one drifted, and `schema ok` when every
side checked matched. When both sides have a problem, the tag names the worse
one; hover it for each side and how many issues. An unchecked request carries
no tag. Expanding the row tags the **Request** and **Response** headings with
that side's outcome — `matches schema`, `fails schema` (or the issue count,
`2 schema issues`), `drift` (or `drift · 1 issue`), nothing when it wasn't
checked — and lists that side's issues right under its heading. A drifting `real` request therefore says which
field drifted rather than only that something did.

To pull up every entry in one state, filter the log API by outcome —
`GET /api/logs?validation=drift` and friends, documented under [Request
logs](api.md#request-logs).

!!! note

    The [console line](console-logs.md) keeps the flags only
    (`mock.validation.request` / `mock.validation.response`). Issue lists stay
    with the bodies and headers in the persisted log, where a size budget
    applies rather than a line-per-request one.

## Redaction

The request log keeps credentials out of what it stores. Every value that
travels under a credential-shaped name is stored as `[REDACTED]`, whole: no
prefix, suffix or hash of it is kept. Routing, templating and `real`
passthrough still see the original request, and the caller still gets the
original response; redaction happens only when the log entry is built.

A name is credential-shaped when, compared case-insensitively, it:

| Rule | Examples |
| --- | --- |
| is one of `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `pwd`, `pin`, `otp` | `Authorization`, `Cookie` |
| contains `token`, `secret`, `password`, `passwd`, `passcode`, `passphrase`, `api-key` / `api_key` / `apikey`, `access-key`, `private-key`, `session`, `cookie`, `credential`, or `auth` (but not `author…`) | `X-API-Key`, `X-Auth-Token`, `access_token`, `refreshToken`, `client_secret`, `sessionId` |
| is listed in [`REQUEST_LOG_REDACT_FIELDS`](../reference/configuration.md) | `REQUEST_LOG_REDACT_FIELDS=x-tenant-key,card_number` |

`www-authenticate` and `proxy-authenticate` are exempt: they carry the
server's challenge, not a credential, and are what you read to debug a `401`.

The rule is applied wherever a name marks a value:

| Where | What is redacted |
| --- | --- |
| Request and response headers | The header's value. A `set-cookie` from a `real` upstream is caught here. |
| Query string | The parameter's value: `?api_key=sk_live_123&page=2` is stored as `?api_key=[REDACTED]&page=2`. Everything else keeps its original encoding. |
| JSON bodies, both sides | The value under a matching key, at any depth and of any type. `{"auth": {"user": "…"}}` stores `"auth": "[REDACTED]"`. |
| Form bodies (`application/x-www-form-urlencoded`) | Parameter values, as for the query string, so an OAuth `client_secret=…` is caught. |
| A fixture's resolved placeholders | A placeholder whose expression reads a matching name, such as `{{header:x-api-key}}` or `{{$.password}}`, records `[REDACTED]` as its value. |
| Passthrough upstream URL and failure message | The redacted query string replaces the original one. |

An oversized JSON body is redacted before it is cut to the capture limit, so
the truncated text never holds an unredacted value. Plain-text bodies and any
other format have no field names to read and are stored as sent.

The rule matches names, so it also catches values that are not secret, such as
a `tokenType` or `sessionTimeout` field. That is the trade: a missed credential
stays in MongoDB until the entry [expires](#browsing-and-retention), while an
extra `[REDACTED]` costs a little detail.

!!! warning "Assertions see the redacted value"

    Anything that reads the log reads the stored copy: the `/logs` page, the
    [log API](api.md#request-logs), MCP, and the Java SDK's `verify`. A
    `withHeader`, `withQueryParam` or `withBodyPath` on a redacted field can only
    match `[REDACTED]`. Assert on what the credential was *for*, such as the
    profile it resolved to.

Values that reach the log under other names are not redacted. If an opaque
token is itself the configured profile ID, it still appears as the resolved
profile ID and decision-trace value, a credential pasted into a URL path
stays in the path, and a fixture that echoes `{{header:x-api-key}}` into a field
named `echo` stores it in the response body. Use synthetic tokens in tests rather than real credentials.

## Distributed trace correlation

When the calling service carries a [W3C Trace
Context](https://www.w3.org/TR/trace-context/) `traceparent` header, the server
records the trace ID it names as a top-level `traceId` on the log entry, prints
it on the [console line](console-logs.md) as `trace.id`, and shows it on the
**Trace** row of the entry's detail at `/logs`. That gives the mock server's own lines a join
key against every other service's lines for the same request, with no
cooperation from the caller — search one trace ID in your aggregator and the
mock server's account of what the fake upstream returned, and why, comes back
with the rest of the trace.

Pull up every entry for one trace with `GET /api/logs?traceId=<id>` (exact
match, unlike the `logId` parameter's prefix search), documented under [Request
logs](api.md#request-logs), or search `trace:<id>` at `/logs`.

Two headers are read, in order:

| Header | Value recorded |
| --- | --- |
| `traceparent` | The 32-hex trace ID out of `00-<trace-id>-<span-id>-<flags>`. |
| `x-request-id` | The header value verbatim — the ID a mesh such as Envoy generates even where nothing is W3C-instrumented. |

So `traceId` is always 32 lowercase hex, or it is a caller-supplied request ID.

A malformed value at either level is **ignored**, never reported as an error:
this is diagnostic metadata and must never affect the response. Ignored are a
`traceparent` that is not lowercase hex in the shape above, the all-zero trace ID
and version `ff` (both invalid per the spec), and an `x-request-id` that is
blank, over 200 characters, or contains control characters. A malformed
`traceparent` falls through to `x-request-id`. An unknown version prefix with
extra trailing fields is *accepted* — the spec reserves the right to append them.

**The field is omitted when the request carried no trace header.** No synthetic
ID is minted: one would join with nothing, and `logId` already answers "identify
this one request". Admin entries (profile saves, progress resets) never carry a
trace ID, having no request context.

!!! note

    Nothing needs configuring for the trace to keep flowing *outward*: `real`
    passthrough already forwards `traceparent` to the upstream API untouched,
    along with every other non-hop-by-hop request header.

Only the trace ID and its sampled flag are read — the caller's span ID is not
recorded, and no spans are emitted. This is log correlation, not an
OpenTelemetry integration. On the console line the sampled flag appears as
`mock.traceSampled`, which explains the otherwise-puzzling case of a trace ID in
these logs whose trace never reached your tracing backend. B3 (`x-b3-traceid`)
and `x-amzn-trace-id` are deliberately not read.

## Console summary

Alongside this persisted log, the server prints a compact summary of each request
to stdout — as a human one-liner by default, or as one ECS-style JSON object per
line for a log aggregator. Which requests are printed, what each severity covers,
and the full JSON field mapping are documented in
[Console logs](console-logs.md).

## Browsing and retention

Browse and [search](ui.md#searching-the-log) the log at `/logs`
(live-updating; search by status, method, endpoint, profile, profile key, log
ID or trace ID — and by [schema validation outcome](#schema-validation-outcomes)
through the API), or from a profile page's **Recent activity** section.
New requests stream in at the top; scroll down to load older entries on demand.
While you are scrolled into history, new arrivals are held behind a **"N new"**
button instead of jumping the list — click it to return to the live view.
Expanding an entry shows its captured request and response bodies with **JSON
syntax highlighting**, in the same palette the [catalog](ui.md#catalog-catalog)
uses for fixtures. Bodies stored as a raw string — XML, form-encoded, plain text —
are shown as-is rather than coloured with the wrong grammar.

<figure class="ms-shot" markdown>
<div class="ms-shot__url">localhost:3000/logs?q=endpoint:wallet_balance profile:customer-123</div>

[![A log entry for POST /wallet/balance expanded: profile ID customer-123, scenario Insufficient funds because of the profile's pick, then the request and response bodies and the log ID](../assets/screenshots/logs-entry-light.webp#only-dark){ loading=lazy }](../assets/screenshots/logs-entry-light.webp)
[![A log entry for POST /wallet/balance expanded: profile ID customer-123, scenario Insufficient funds because of the profile's pick, then the request and response bodies and the log ID](../assets/screenshots/logs-entry-dark.webp#only-light){ loading=lazy }](../assets/screenshots/logs-entry-dark.webp)

</figure>
Every logged request response carries an `x-mock-log-id` header naming its entry —
print it on a test failure and paste it into the `/logs` search to jump straight to
that request's trace. Ignored `/_next/` responses do not carry that header.
Entries expire after a retention window that defaults to **24 hours** and is
configurable with `REQUEST_LOG_TTL_DURATION` (a duration string like `30m`,
`24h`, or `7d`; see [Configuration](../reference/configuration.md#app-configuration)).
They are also deleted with their profile and can be cleared from the UI; request
and response bodies over 16&nbsp;KB are stored truncated.

## Timestamps

Every row shows its time of day down to the millisecond — `21:14:30.421` —
rendered in **your browser's timezone**. The page heading names the zone in
use, as `Times in Asia/Kolkata (GMT+5:30)`, and so does a profile page's
**Recent activity** heading.

A divider with a tab carries the date (`2026-08-04`) above the first entry of
each day.
That matters because the retention window spans midnight even at its 24-hour
default, so a time of day alone can't separate today's `21:14` from
yesterday's.

Hover a timestamp to read the same instant in **UTC**. That is the value to
correlate against — [console logs](console-logs.md) print `@timestamp` in UTC,
and so does every other UTC-keyed aggregator — while the row itself stays on the
clock you are actually reading it by.

!!! note

    The two surfaces disagree on purpose. A row showing `21:14:30.421` and a
    console line showing `20:14:30.421Z` are the same request from a `GMT+1`
    browser, not two requests — the tooltip is what proves it.
