---
description: "The management dashboard at /: profiles, global mocks, catalog browsing, and live log views."
---

# The dashboard

The management UI at `/` on the admin port (`http://localhost:3000/` by default) is the human control surface for a running
mock server — the same operations the [Runtime-control API](api.md) exposes to
scripts, plus live views the API doesn't render. That port serves no mocks, so
the UI can never collide with a mocked route, and like the API it is
**unauthenticated** — built for local dev and CI, not for exposure.

Five pages, all reachable from the header:

| Page | What it's for |
| --- | --- |
| [Profiles](#profiles) (`/`) | Create profiles and pick scenarios per caller |
| [Global mocks](#global-mocks-global-mocks) (`/global-mocks`) | The shared pick for each profile-less endpoint |
| [Catalog](#catalog-catalog) (`/catalog`) | Browse every declared system, endpoint, and scenario |
| [Logs](#logs-logs) (`/logs`) | The live request log with decision traces |
| [Environment](#environment-environment) (`/environment`) | The configuration the server is actually running with |

The header reads `mock-server/` and the server's version. When
`MOCK_ENVIRONMENT_NAME` is set, a tab below them names the deployment —
`staging`, `ci`, `dev-alex` — so a browser tab pointed at a shared instance is
never mistaken for your local one. Leave it unset and no tab appears. See [Configuration](../reference/configuration.md).

## Profiles (`/`)

The home page lists every stored [profile](../building/profiles.md), with
the total count beside the heading and a **Create new profile** button. Each
row shows:

| Column | Shows |
| --- | --- |
| Profile ID | Links to the profile's page |
| Display name | `—` when the profile has none |
| Modified | When the profile was last saved, in UTC |
| Expiry | For a profile created through the API, when it [expires](../building/profiles.md#profile-expiry) ("Expires in 3h"). A profile created here never expires |
| Last used | How long ago a mocked request last used the profile ("5m ago"); hover for the UTC time |

**Last used** is stored on the profile each time a mocked request uses it, at
most once a minute, so it can read up to a minute earlier than the latest
request. It doesn't come from the [request log](request-logs.md#browsing-and-retention),
so it outlasts the log's retention window and survives clearing the log. A
profile no mocked request has used shows `—`; so does a profile from an earlier
release, until its next request. Saving a profile doesn't count as using it.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Mock profiles</div>
<div class="ms-shot__url">localhost:3000/</div>

[![The Mock profiles page: a search box above a table of seven profiles, each with its display name, modified time, expiry and when it was last used](../assets/screenshots/profiles-list-light.webp#only-light){ loading=lazy }](../assets/screenshots/profiles-list-light.webp)
[![The Mock profiles page: a search box above a table of seven profiles, each with its display name, modified time, expiry and when it was last used](../assets/screenshots/profiles-list-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/profiles-list-dark.webp)

</figure>

A profile whose saved picks reference scenarios the catalog no longer declares
carries a `stale` tag, so catalog drift is visible from the list rather than
discovered on a `500`.

The list is newest-modified first and loads 50 profiles at a time. With more
than that, scrolling to the bottom loads the next 50, and "All N profiles
shown." marks the end once the last one has loaded.

### Finding a profile

The search box above the list narrows it as you type. Press `/` anywhere on
the page to jump to it, and Escape to clear it. A profile matches when either:

- its **profile ID starts with** what you typed — `customer-10` finds
  `customer-101` and `customer-102`. This match is case-sensitive.
- **every word** you typed is a whole word of its display name or ID, in any
  case — `gold tier` finds a profile named "Gold Tier", and `102` finds
  `customer-102`, because hyphens and other punctuation split an ID into words.
  Part of a word doesn't match: `gol` finds nothing.

!!! note "On Amazon DocumentDB, word matches are looser"
    DocumentDB builds only English text indexes, so the second rule changes there:
    a profile matches when **any** word you typed is a word of its display name
    or ID (`silver tier` also finds "Gold tier"). Words are matched by stem, so
    `tier` finds "Bronze tiers", and common English words such as `the` find
    nothing. Profile ID prefixes match as above.

Matches stay in newest-modified order and load 50 at a time like the full
list, and a line beside the box counts them ("3 of 214 profiles match"). The
search is part of the URL (`/?q=gold`), so a filtered list can be bookmarked
or shared, and Back returns to the previous search.

Press **Enter** to open a profile directly when what you typed is exactly its
ID. When nothing matches, the list says so ("Nothing matches "gol"").

Saving or deleting a profile brings you back to the list with a note saying
what happened: "Created customer-123.", "Saved customer-123." or "Deleted
customer-123.". Each row the save wrote gets a tag — `new` for a profile it
created, `updated` for one that already existed. The note and tags show once:
refreshing the page, or coming back to it with the browser's Back button, shows
the plain list.

A profile's page lists every profiled endpoint under a tab for its system,
which also shows the system's port and how many endpoints it has. Each endpoint
has two tabs, **Single** and **Sequence**:

- **Single** picks one scenario, one chip per choice: any declared
  fixture-backed scenario, a resolver-backed scenario — its chip shows a
  `file-code` icon in place of the selection hole, see [Code-backed scenario
  resolvers](../building/dynamic.md#selecting-a-resolver-backed-scenario) — or
  `Passthrough` (`real`), always last and shown with a `globe` icon in the same
  slot. The picked chip is filled: green for the endpoint's `default`, yellow
  for any other scenario, and red for `Passthrough`, which also puts a `live`
  stamp beside the chips. `Passthrough`'s chip carries a warning triangle beside
  its label whenever the system's `baseUrlEnv` isn't set, or when either of the
  `clientCertEnv` / `clientKeyEnv` variables it declares for [mTLS
  passthrough](../building/scenarios.md#upstreams-that-require-mtls) isn't —
  whether or not it's the current pick.
- **Sequence** turns the pick into an ordered
  [scenario sequence](../building/scenarios.md#scenario-sequences) served
  call-by-call, with live progress: a check on each step already served, a
  `next` tag on the step the next call gets, "N calls served", and a **Reset
  progress** button. The last step reads "repeats for every further call". Each
  step is a dropdown offering the same scenarios, its closed trigger filled
  like a picked chip; every open option shows the scenario's `summary` as a
  second line beneath its name, and nothing inside the open dropdown is
  clickable beyond picking an option. **Add step** appends one, the handle
  before a step drags it (or press the arrow keys on the handle), and the `×`
  after it removes it.
- Whenever the current selection involves a resolver-backed slug, a **Reset
  resolver history** button clears that endpoint's
  [history windows](../building/dynamic.md#history).

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Frozen account, flaky greeting</div>
<div class="ms-shot__url">localhost:3000/profiles/customer-123</div>

[![The profile page for customer-123: its ID and display name above the Hello System endpoints, each with Single and Sequence tabs and a chip for every scenario, the picked one filled](../assets/screenshots/profile-editor-light.webp#only-light){ loading=lazy }](../assets/screenshots/profile-editor-light.webp)
[![The profile page for customer-123: its ID and display name above the Hello System endpoints, each with Single and Sequence tabs and a chip for every scenario, the picked one filled](../assets/screenshots/profile-editor-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/profile-editor-dark.webp)

</figure>

Hovering, or tabbing to focus, a chip or a closed step trigger opens a hover
card with its name, an HTTP status tag (fixture-backed scenarios only — a
resolver or `Passthrough` has no status of its own), and its `summary` when
one is set. A fixture or resolver card adds a "View full response →"
(resolver: "View resolver code →") link that opens a modal — closed with
Escape or its close button, without leaving the page — showing the same
rendered content the [catalog](#catalog-catalog) page shows (the response
body for a fixture, the resolver's source for a resolver), plus an `Open
<endpoint> in the catalog` link. `Passthrough`'s card has a `live` stamp and no
link, and shows either the resolved upstream URL (`→ http://localhost:9999`)
when the system's `baseUrlEnv` is set, or a warning naming the unset env var
(`HELLO_SYSTEM_URL is not set. Requests will fail.`) when it isn't — the same
check (plus one such warning per unset client certificate variable) behind the chip's warning triangle and the [Environment
page](#environment-environment)'s Upstream group. Opening a step's dropdown
closes that step's card.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Frozen account, flaky greeting</div>
<div class="ms-shot__url">localhost:3000/profiles/customer-123</div>

[![Hovering the Frozen chip on the Customer Status endpoint opens a card reading Frozen, HTTP 200 OK, the scenario's summary and a View full response link](../assets/screenshots/scenario-hover-card-light.webp#only-light){ loading=lazy }](../assets/screenshots/scenario-hover-card-light.webp)
[![Hovering the Frozen chip on the Customer Status endpoint opens a card reading Frozen, HTTP 200 OK, the scenario's summary and a View full response link](../assets/screenshots/scenario-hover-card-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/scenario-hover-card-dark.webp)

</figure>

The card is built for a pointer. On a keyboard or a touch device, use the
endpoint's **View in catalog** link instead, which shows every scenario's
summary and rendered content in one place.

### Creating several profiles at once

The new-profile page creates one profile by default. **Create several**, beside
the Profile ID label, switches the ID field to a list, and pasting text that
holds more than one ID into the single field switches it for you. The display
name and every scenario pick on the page apply to each profile in the batch.

- **Entering IDs.** Put one ID per line, or separate them with commas,
  semicolons, tabs or spaces, so a spreadsheet column and a CSV row both paste
  as-is. An ID therefore can't contain any of those characters in this mode.
  Repeats are dropped, and a line under the field counts the distinct IDs, the
  duplicates ignored and how many already have a profile.
- **IDs that already exist.** These are listed in a warning with a **Skip
  them** / **Overwrite them** choice. Skipping is the default and leaves those
  profiles untouched. Overwriting replaces their display name and scenario
  picks, exactly as saving each one from its own page would.
- **Saving.** The header button names what it does: `Create 10 profiles`, or
  `Save 12 profiles` when the batch overwrites some. It's disabled while the
  batch would save nothing. Afterwards the profile list opens with a note
  that names any IDs it skipped ("Created 10 profiles. Skipped 2 that already
  existed: customer-102, customer-107."; past five it adds "and N more"), and
  each row the batch wrote is tagged `new` or `updated`.

**Single profile**, in the same spot, switches back and keeps the first ID in
the list.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">New mock profiles</div>
<div class="ms-shot__url">localhost:3000/profiles/new</div>

[![The new-profile page in Create several mode: five pasted IDs, a line reading 4 IDs, 1 duplicate ignored, 2 already exist, and a warning listing customer-101 and customer-102 with a Skip them or Overwrite them choice](../assets/screenshots/create-several-light.webp#only-light){ loading=lazy }](../assets/screenshots/create-several-light.webp)
[![The new-profile page in Create several mode: five pasted IDs, a line reading 4 IDs, 1 duplicate ignored, 2 already exist, and a warning listing customer-101 and customer-102 with a Skip them or Overwrite them choice](../assets/screenshots/create-several-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/create-several-dark.webp)

</figure>

### Switch passthrough to mocks

When the server runs with `PASSTHROUGH_AS_DEFAULT=true`, every endpoint starts
on `Passthrough`, so turning a profile into a fully mocked one would mean
clicking through each endpoint. Instead, the header of the new-profile and
edit-profile pages shows **Switch passthrough to mocks** beside **Save profile**,
with a count of the endpoints it would change. Clicking it switches every
endpoint in **Single** mode that is on `Passthrough` to its `default`
scenario:

- An endpoint already on another scenario keeps it.
- An endpoint in **Sequence** mode is left alone, even if a step is
  `Passthrough`.
- Nothing is stored until you press **Save profile**.

After the click the button reads **Undo — N switched to mocks**, and undoing
puts those endpoints back on `Passthrough`. Any change you make to the form
afterwards retires the undo, and an endpoint you have already moved off
`default` is never reverted. The button is hidden whenever no endpoint is on
`Passthrough`, and never appears under `PASSTHROUGH_AS_DEFAULT=false`.

Profiles store **deltas**: leaving an endpoint on the implicit scenario stores
nothing. A pick that has gone stale (its scenario file was removed) comes first
among the endpoint's chips, dashed and with its slug struck through, with no
hover card or modal to disclose, under a line that names it: "The saved pick
`frozen` is no longer in the catalog. Pick a scenario and save." A warning note
under the page heading counts the stale picks and names their endpoints, with
**Show it** to jump to the first, and **Save profile** stays disabled until
each has a valid scenario. Below the heading, the page shows when the profile
was created and modified, and when it expires if it has an expiry. The page
also carries a copy-the-profile-ID button beside the ID, a **Recent activity**
section (that profile's slice of the [request log](request-logs.md)), and
**Delete profile**, the bin button beside **Save profile**, which cascades to
the profile's mappings, sequence progress, resolver history, and logs. It asks
first, in a dialog that lists what goes with the profile.

## Global mocks (`/global-mocks`)

One page listing every `mockType: "global"` endpoint with its scenario chips —
the shared selection that applies to **every** caller of that endpoint (see
[Endpoints](../building/endpoints.md)) — and **Save global mocks** in the page
head. There are no sequences here, so an endpoint has no **Single** and
**Sequence** tabs. The same delta rule, chip colours, hover cards, and response
modal from the [Profiles](#profiles) page apply: setting an endpoint back to
the implicit scenario clears its stored override, and resolver-backed picks get
the same `file-code` icon and **Reset resolver history** button as on a profile
page. Saved selections that no longer match the catalog are counted in a
warning note at the top of the page. An endpoint whose
effective pick is `Passthrough` shows a warning when its system's base URL is
unset, and another when the system declares a
[client certificate](../building/scenarios.md#upstreams-that-require-mtls) whose
`clientCertEnv` or `clientKeyEnv` variable is unset, or set but unusable (not
PEM, an encrypted key, or a key that does not match the certificate) — in each
case requests for that endpoint return `500` until it is fixed. The warning
names the variable at fault, never its value.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Global mocks</div>
<div class="ms-shot__url">localhost:3000/global-mocks</div>

[![The Global mocks page with the Account Balance endpoint set to its dynamic resolver, shown with a file-code icon, and a Reset resolver history button](../assets/screenshots/global-mocks-light.webp#only-light){ loading=lazy }](../assets/screenshots/global-mocks-light.webp)
[![The Global mocks page with the Account Balance endpoint set to its dynamic resolver, shown with a file-code icon, and a Reset resolver history button](../assets/screenshots/global-mocks-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/global-mocks-dark.webp)

</figure>

## Catalog (`/catalog`)

A read-only view of everything the catalog declares. The page opens with a list
of systems on the left; each entry shows the
[port](../building/endpoints.md#system-ports) that system listens on and the
base URL it forwards passthrough and unmatched requests to — the value of its
`baseUrlEnv` variable. An entry reads **base URL not set** when that variable is
unset, and the selected system then shows a note naming the variable to set;
a lock icon marks a system that presents a client certificate when forwarding.
Each of the selected system's endpoints shows its default scenario and how many
scenarios it has; a global endpoint carries a blue `global` stamp, and one
backed by a [schema](../building/schemas.md) a `schema verified` tag.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Catalog</div>
<div class="ms-shot__url">localhost:3000/catalog</div>

[![The Catalog page: Hello System on port 4001, forwarding to http://localhost:9999, and its five endpoints with their default scenario and scenario counts](../assets/screenshots/catalog-systems-light.webp#only-light){ loading=lazy }](../assets/screenshots/catalog-systems-light.webp)
[![The Catalog page: Hello System on port 4001, forwarding to http://localhost:9999, and its five endpoints with their default scenario and scenario counts](../assets/screenshots/catalog-systems-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/catalog-systems-dark.webp)

</figure>

Selecting a system lists its endpoints. The selection lives in the query string
(`/catalog?system=hello-system`), so it survives a reload and can be shared
as a link; without `system`, or with a slug the catalog doesn't declare, the
first system is selected. The **← Catalog** link on an endpoint page returns to
that endpoint's system.

Each endpoint page lists every scenario, `Passthrough` last, each one a section
that folds; **Expand all** and **Collapse all** fold or open every one at once.
The endpoint's default scenario carries a blue `default` stamp. A fixture-backed
scenario shows its name, status tag and `summary` when one is set, then the
headers the fixture sets and its body under `<slug>.json`; a resolver-backed
scenario shows the resolver's JavaScript source, syntax-highlighted, under
`<slug>.mjs`; `Passthrough` shows where it forwards to, or that the base URL
is not set. A **Copy as cURL** button builds a runnable sample
request for the endpoint, addressed to the system's port on the host you're
browsing — including a placeholder `authorization` header when
the endpoint is profiled by a [Bearer selector](../building/profiles.md).

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Hello World</div>
<div class="ms-shot__url">localhost:3000/catalog/hello-system/hello_world</div>

[![The Hello World endpoint page: its system, its $.customerId profile selector read from the request body, and each scenario with its fixture's JSON body, the default one stamped](../assets/screenshots/catalog-endpoint-light.webp#only-light){ loading=lazy }](../assets/screenshots/catalog-endpoint-light.webp)
[![The Hello World endpoint page: its system, its $.customerId profile selector read from the request body, and each scenario with its fixture's JSON body, the default one stamped](../assets/screenshots/catalog-endpoint-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/catalog-endpoint-dark.webp)

</figure>

Above the scenarios, the endpoint's **Profile** row shows its
`profileIdSelector` and where it is read from (`$.customerId`, read from the
request body). An endpoint that finds its profile through a [profile
key](../building/profiles.md#profile-key-mappings) shows a **Profile via** row
instead, reading `order-id` from `orderId`, read from the path: the namespace it
looks up, then the selector that extracts the key. Each `captureProfileKeys`
entry reads the same way on the **Captures** row (`order-id` from `$.orderId`,
read from the request body).

Use it to answer "what can I even pick?" without reading catalog files — it is
the browsable form of `GET /api/catalog`.

## Logs (`/logs`)

The live request log: every request the server received, newest first and
streaming in at the top, as one table. On a wide monitor the page grows to
1920px across, where the other pages stop at 1280px. Each row reads across
fixed columns:

| Column | Shows |
| --- | --- |
| Time | Time of day in your browser's timezone, which the heading names ("Times in UTC"). A tab with the date marks each new day |
| Status | The response status as a tag: green for 2xx, yellow for 3xx, red for 4xx and 5xx |
| Method | The request method |
| Path | The request path and query string |
| System | The catalog system that received it, shown only when the catalog has more than one |
| Endpoint · outcome | The matched endpoint and the scenario it served (`Create Order · Accepted`), or the error as an alert tag (`Create Order · mapping conflict`). A row backed by a schema adds a tag with the result: `schema ok`, `request invalid`, `response drift` |
| Profile | The resolved profile, struck through when no such profile exists. Hover the row for an arrow that opens the profile |

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Request logs</div>
<div class="ms-shot__url">localhost:3000/logs</div>

[![The Request logs page: a search box and Live toggle above rows of requests with their time, status, method, path, endpoint and outcome, and profile, two failed ones marked with an alert tag](../assets/screenshots/logs-list-light.webp#only-light){ loading=lazy }](../assets/screenshots/logs-list-light.webp)
[![The Request logs page: a search box and Live toggle above rows of requests with their time, status, method, path, endpoint and outcome, and profile, two failed ones marked with an alert tag](../assets/screenshots/logs-list-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/logs-list-dark.webp)

</figure>

A row that ended in an error says so with an alert tag, marked with a warning
icon, in its outcome column. Saving a profile or resetting its progress adds a
row tagged `admin` that reads `profile saved` to the same table, with no
status. A save's row names what it changed —
`Display name, Hello World` — and expanding it lists every change, before and
after: the display name, each endpoint's
scenario pick, and the expiry. Picks are drawn the way the profile page draws
them — the endpoint's method, path and name, then the old pick struck through
and the new one as its usual coloured chip, with numbered steps for a sequence.
A save that creates a profile reads `profile created` instead, and expands to
what it was created with, without the "before" side. A save that changes
nothing adds no row, unless it created the profile. Admin rows with nothing more to show — a progress reset,
or a save logged before changes were recorded — don't expand; hover one for its
log ID.
**Live**, at the right of the heading, pauses and
resumes the stream.

The `⋯` menu beside it clears the log, with two choices when there's a search:

- **Clear N entries matching the search…** deletes exactly what the search
  shows. Its confirmation names the search and how many other entries stay.
- **Clear all logs (N entries)…** deletes every entry, whatever the search,
  after a confirmation that says how many go and, while you're searching, that
  the search doesn't limit it.

Without a search, only **Clear all logs** is offered. Neither can be undone.

Each entry expands to its full decision trace and captured request/response,
with how long the request took beside the **Response** heading.
In an expanded entry, the **Scenario** row names what was served and, after
it, why: *profile's pick*, *sequence step 2 of 3, call 4*, *default, nothing
picked*, *global mock*, or the `UNMOCKED_USERS` / `UNMATCHED_ENDPOINTS` setting
that decided it. Hover the reason for the full explanation. **Change** beside it
opens where that pick is made: the profile, or **Global mocks**. For the two
settings, **See setting** opens the **Environment** page. A scenario chosen by a
[resolver](../building/dynamic.md) reads `resolver → scenario`. The
**Profile ID** row shows the resolved profile. When
the endpoint resolves through a profile key, the key it looked up comes first
(`order-id ord-42 → customer-123`). The **Captured** row shows each key the
request stored. Hover one for the selector that produced its value.
What a log entry records — and how `x-mock-log-id` response headers let a
failing test jump straight to its own trace — is covered in
[Request logs](request-logs.md) — including how each row's
[timestamp](request-logs.md#timestamps) is rendered in your browser's timezone
and carries UTC on hover. A row backed by a schema shows its
[validation outcome](request-logs.md#schema-validation-outcomes) as a tag:
`schema ok` when every side checked matched, or the worse problem, such as
`request invalid` or `response drift`. Expanded, it tags the **Request** and
**Response** headings with each side's outcome and lists the offending paths
under them. An expanded entry shows its log ID at the foot, beside **Copy as
cURL**, and the caller's [distributed-trace
ID](request-logs.md#distributed-trace-correlation) on a **Trace** row when the
request carried one.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Request logs</div>
<div class="ms-shot__url">localhost:3000/logs?q=endpoint:wallet_balance profile:customer-123</div>

[![A log entry for POST /wallet/balance expanded: profile ID customer-123, scenario Insufficient funds because of the profile's pick, then the request and response bodies and the log ID](../assets/screenshots/logs-entry-light.webp#only-light){ loading=lazy }](../assets/screenshots/logs-entry-light.webp)
[![A log entry for POST /wallet/balance expanded: profile ID customer-123, scenario Insufficient funds because of the profile's pick, then the request and response bodies and the log ID](../assets/screenshots/logs-entry-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/logs-entry-dark.webp)

</figure>

### Searching the log

One search box narrows the list as you type; press `/` anywhere on the page to
jump to it. Plain words are matched anywhere
in the path, profile ID, log ID, endpoint, error code, error message, trace ID,
and any profile key the request captured or was looked up by, ignoring case:
`ord-42` finds the order that captured that key and every later call that used
it. Request and response bodies aren't searched.

Add `filter:value` terms to narrow further. Every term must match:

| Filter | Matches | Example |
| --- | --- | --- |
| `status:` | A full code, or every code starting with a shorter prefix: `4`, `4x` and `4xx` all mean 400–499, and `40` means 400–409 | `status:4xx` |
| `method:` | The request method, in any case | `method:post` |
| `endpoint:` | An endpoint slug | `endpoint:create_order` |
| `scenario:` | The scenario that served the request, by slug. `default` exists on most endpoints, so pair it with `endpoint:`. `passthrough` finds forwarded requests | `scenario:frozen` |
| `profile:` | A profile ID, exactly | `profile:customer-123` |
| `key:` | A profile key, exactly, in any namespace | `key:ord-42` |
| `<namespace>:` | A profile key in one namespace your catalog captures | `order-id:ord-42` |
| `system:` | A system slug | `system:hello-system` |
| `is:` | `error` for failed requests, `unmatched` for requests no endpoint matched, `admin` for admin rows | `is:unmatched` |
| `log:` | The start of a log ID, as pasted from an `x-mock-log-id` header | `log:lg_4f2a` |
| `trace:` | A [distributed-trace ID](request-logs.md#distributed-trace-correlation), exactly | `trace:0af76519…` |

Wrap a value with spaces in quotes: `profile:"customer 123"`. A filter whose
value can't match anything, such as `status:abc`, empties the list and says why
under the box, rather than being ignored.

The box suggests filter names as you type, then values for the one you're
on: your endpoints with their method and path, your profiles, status ranges,
and scenarios — only that endpoint's when the search already names one.
Arrow keys move through the suggestions, and Tab or a click takes one.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Request logs</div>
<div class="ms-shot__url">localhost:3000/logs?q=endpoint:</div>

[![The log search box holding endpoint: with a list of suggestions below it, one per endpoint with its method and path](../assets/screenshots/logs-search-light.webp#only-light){ loading=lazy }](../assets/screenshots/logs-search-light.webp)
[![The log search box holding endpoint: with a list of suggestions below it, one per endpoint with its method and path](../assets/screenshots/logs-search-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/logs-search-dark.webp)

</figure>

Clicking a status, method, endpoint, scenario, system or profile in any row
adds it to the search.

The search lives in the URL (`/logs?q=status:4xx profile:customer-123`), so a
filtered view survives a reload and can be shared. A profile page's **View all
logs** opens the log searched to that profile.

## Environment (`/environment`)

Every [configuration setting](../reference/configuration.md) the server was
started with, grouped by category, each row showing the live value and a status
tag — `set` (explicitly configured), `default` (falling back to the
documented default, shown as `(default: …)`), `unset` (no value and no
default), or `invalid` (set, but not usable). Secret values such as
`MONGODB_CONNECTION_STRING` are shown as `Hidden`, never echoed.

The **Upstream** group has one row per distinct `baseUrlEnv` declared in the
catalog, naming the systems it feeds — the quickest way to confirm whether
`real` passthrough for a system is actually configured before a request fails
for the missing URL (see
[Scenarios](../building/scenarios.md#scenarios-the-real-passthrough)). A system
that declares a [client certificate](../building/scenarios.md#upstreams-that-require-mtls)
adds a row each for its `clientCertEnv` and `clientKeyEnv` variables. Those show
only whether the variable is set — the certificate and key are never rendered. A
pair that is set but unusable gets an `invalid` tag on both rows, with the
reason in the description.

<figure class="ms-shot" markdown>
<div class="ms-shot__tab">Environment</div>
<div class="ms-shot__url">localhost:3000/environment</div>

[![The Environment page: the build version and commit, then a table of settings with their value, a set or default status tag and a description](../assets/screenshots/environment-light.webp#only-light){ loading=lazy }](../assets/screenshots/environment-light.webp)
[![The Environment page: the build version and commit, then a table of settings with their value, a set or default status tag and a description](../assets/screenshots/environment-dark.webp#only-dark){ loading=lazy }](../assets/screenshots/environment-dark.webp)

</figure>
