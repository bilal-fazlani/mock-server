---
description: "MockServerContainer and MockServerClient as plain Java objects, for TestNG, Spock, Kotest, or no test framework at all."
---

# Testcontainers & the client

Two of the four modules carry no test framework at all. Reach for them when the
[JUnit DSL](junit.md) is the wrong shape:

- **TestNG, Spock, Kotest, or no test framework** — `MockServerContainer` and
  `MockServerClient` are ordinary Java objects.
- **A second server in one test class**, which the JUnit extension refuses.
- **Something the DSL does not cover** — staged multi-endpoint writes, log
  queries, or reading a stored profile back.

Inside a JUnit suite, `mock.client()` and `profile.client()` hand you the same
client the DSL is driving. Nothing here needs a second one.

## Add the dependency

Declare one of the two, not both — `mock-server-testcontainers` brings
`mock-server-client` with it. Take the client alone when the server is already
running and nothing needs to start a container.

```kotlin
// build.gradle.kts — one of these, not both
testImplementation("com.bilal-fazlani:mock-server-testcontainers:6.0.0")  // container + client
testImplementation("com.bilal-fazlani:mock-server-client:6.0.0")          // client alone
```

```xml
<!-- pom.xml — swap the artifactId for mock-server-client to take the client alone -->
<dependency>
  <groupId>com.bilal-fazlani</groupId>
  <artifactId>mock-server-testcontainers</artifactId>
  <version>6.0.0</version>
  <scope>test</scope>
</dependency>
```

Neither carries a test framework, so your own runner's dependencies are yours to
declare. See [the versions the SDK pins](index.md#the-versions-the-sdk-pins) —
the Jackson floor there is the one that bites.

## The container

`MockServerContainer` is a Testcontainers `GenericContainer`. Every inherited
method — environment variables, networks, log consumers, reuse — works as usual;
this class adds only what is specific to the image.

```java
MockServerContainer server =
        new MockServerContainer().withCatalog(Path.of("src/test/resources/catalog"));
server.start();

server.client()
        .profile("customer-123")
        .endpoint("payments", "charge").serves("card_declined")
        .apply();

// …point the system under test at server.systemBaseUrl("payments"), then:
server.stop();
```

`baseUrl()` is the **admin** URL: the control API and the dashboard, nothing
mocked. Every catalog system listens on a port of its own, and
`systemBaseUrl(slug)` is the URL to hand the code under test in place of that
upstream.

| Member | Purpose & rules |
| --- | --- |
| `new MockServerContainer()` | Runs `ghcr.io/bilal-fazlani/mock-server:latest`. |
| `new MockServerContainer(String \| DockerImageName)` | Runs an explicit image. Parsed as a **whole reference**, not a bare tag. An image that is not `DEFAULT_IMAGE_NAME` must declare compatibility with `asCompatibleSubstituteFor`, for a private mirror or a fork. |
| `withCatalog(String \| Path)` | Bind-mounts the directory read-only and points `CATALOG_PATH` at it. Reads the `port` of every `<system>/_system.json` under it, and exposes those ports together with the admin port. A **filesystem path, not a classpath resource**: a relative one resolves against the JVM's working directory, which Gradle and Maven both default to the module directory. Throws `IllegalArgumentException` at this call — not at `start()` — if the path is not an existing directory. |
| `withBuiltInCatalog(Consumer<CatalogPorts>)` | For an image with the catalog copied in, where there is no folder to read ports from: `ports -> ports.server(3000).system("payments", 9001)`. `server(…)` is optional and defaults to 3000; every system must be declared. Replaces whatever was exposed before. See [A catalog built into the image](#a-catalog-built-into-the-image). |
| `withStartupTimeout(Duration)` | Inherited. How long to wait for health; `DEFAULT_STARTUP_TIMEOUT` is 2 minutes. Applies only to a server that is still running: one that exits fails at once instead of waiting this out. |
| `baseUrl()` | The **admin** URL, `http://host:mappedPort` — no trailing slash, no path. It serves `/` and `/api` only. |
| `systemBaseUrl(String slug)` | One system's URL, built from the mapped port of the system's own port — what the code under test calls. Throws `IllegalArgumentException` for a slug the catalog does not have. |
| `client()` | A `MockServerClient` bound to `baseUrl()`, created on first call and cached with its catalog. |

Give the container **exactly one** of `withCatalog` and `withBuiltInCatalog`.
Calling both fails at the second call with an `IllegalStateException`. Calling
neither leaves the server with no catalog, and it exits with `catalog directory
not found`; the default image contains none.

`start()` does not return until `GET /api/health` answers `200`, which the
server reports only once every system's port is listening. The container's
port opens before its MongoDB connection is established, so a listening socket
alone does not mean a mocked call can be served yet.

### A catalog built into the image

An image of your own, built `FROM` the default one with a catalog copied in,
cannot have its ports read before it starts, so declare them instead of calling
`withCatalog`:

```java
MockServerContainer server = new MockServerContainer("registry.example.com/team/payments-mock:1.4")
        .withBuiltInCatalog(ports -> ports
                .server(3000)                  // optional, defaults to 3000
                .system("payments", 9001)
                .system("orders", 9002));
```

The image name is parsed as a whole reference, and an image that is not
`DEFAULT_IMAGE_NAME` still needs `asCompatibleSubstituteFor`, as above.

### The check after start

Once the server is healthy, the container compares each system's `port` in the
server's catalog with the ports it exposed. A system the server has but you did
not declare, one you declared that the server lacks, or a wrong number fails
`start()` with a `ContainerLaunchException` before any test runs. It applies to
`withCatalog` as well as `withBuiltInCatalog`. A message looks like:

```text
mock-server's system ports do not match the ones exposed:
  `payments` listens on 9002 in the image's catalog, but `withBuiltInCatalog` declared 9001.
```

Every disagreement is listed, one line per system.

### A server that cannot start

A server that exits instead of becoming healthy, on a missing or invalid catalog
say, fails `start()` within seconds rather than after the startup timeout. The
exception is a `MockServerExitedException`, which extends Testcontainers'
`ContainerLaunchException`, so an existing `catch` still matches. Its message
holds the exit code and the last 20 lines of the server's output, so the reason
reaches the test report without an SLF4J binding on the classpath:

```text
mock-server exited with code 1 while starting (image ghcr.io/bilal-fazlani/mock-server:latest). Its output:
  mock-server: cannot start: catalog directory not found: /app/catalog
  Pass the catalog directory as an argument, set CATALOG_PATH, or in Docker mount one at /app/catalog (-v "$(pwd)/catalog:/app/catalog:ro").
```

Read `exitCode()` and `output()` (the whole output, not only the tail) rather than
parsing the message, whose wording may change. A wait strategy replaced with
`waitingFor(...)` gets the same exit check.

### What a started container reports

Once health is green, the container names the build that came up — through its
own logger, the one already printing `Creating container for image`, so it lands
in the same block a test run is read from:

```text
INFO tc.ghcr.io/bilal-fazlani/mock-server:latest -- Container ghcr.io/bilal-fazlani/mock-server:latest started in PT1.37S
INFO tc.ghcr.io/bilal-fazlani/mock-server:latest -- mock-server 0.10.1 (sha 11467c7) - image ghcr.io/bilal-fazlani/mock-server:latest
```

On `latest` a second line follows, naming it as a moving tag and giving the pull
that refreshes it. That is the case worth calling out: Testcontainers pulls an
image only when it is **absent** locally, so a `latest` cached months ago is
served indefinitely and starts identically to a fresh one. Without the version
line, a suite failing against a long-fixed bug looks like a bug in the server, or
a lie in these pages — and nothing on screen names the build responsible.

Neither line can fail a start. A server that answers the health probe but not the
version call downgrades to a warning and the container comes up regardless.

The version is also readable in code, from the same place: `client().health()`
returns `version()` and `sha()`.

The default tag is `latest`, so pin the version in CI: a suite that passed
yesterday can otherwise fail today against a server that changed underneath it,
for reasons unconnected to the change under test. Combine the default name with a
tag rather than reaching for a static helper:

```java
new MockServerContainer(MockServerContainer.DEFAULT_IMAGE_NAME.withTag("0.23.0"));
```

Pick the tag from the
[releases](https://github.com/bilal-fazlani/mock-server/releases) — every release
is published as an image tag, and nothing else is. The SDK needs server **0.19.0
or newer** — see [Compatibility](index.md#compatibility).

!!! warning "The catalog must be world-readable"

    The container runs as a fixed, unprivileged, non-root user, so every file
    under the mounted directory must be at least world-readable and every
    directory world-traversable on the host — which a checked-out git working tree
    already is (`644`/`755`). A directory locked down to its owner alone reads as
    empty, or fails, inside the container even though it looks fine outside.

The server reads its catalog once, at its own startup. Editing the mounted
directory while the container runs changes nothing until it restarts. Treat one
`MockServerContainer` as good for one start/stop cycle — a restart that remaps the
port leaves an already-obtained `client()` addressing the old one.

## The runtime-control client

`MockServerClient` is a fluent client for the whole [runtime-control
API](../driving/api.md). Instances are thread-safe and meant to be shared, one per
server; the handles they hand out are per-interaction builders and are not.

```java
import com.bilalfazlani.mockserver.client.MockServerClient;

MockServerClient client = MockServerClient.create("http://localhost:3000");
```

The URL is the **admin** port. A client never talks to a system's port; those
are for the code under test.

`MockServerClient.builder(baseUrl)` changes the defaults: a 5-second connect
timeout, a 10-second request timeout, the `ObjectMapper` JSON handling is derived
from (copied, never mutated), or the whole `HttpClient`.

Every type this client hands back is in that same package,
`com.bilalfazlani.mockserver.client` — `ProfileHandle`, `GlobalMockScenario`,
`LogSummary`, `LogEntry`, `ValidationFilter`, `Health`, and the four client
exceptions under [Failures](#failures). The container and its
`MockServerExitedException` are the exceptions, in
`com.bilalfazlani.mockserver.testcontainers` as above.

### Profiles

Unlike the JUnit DSL, a `ProfileHandle` **stages** locally and sends nothing until
`apply()`:

```java
client.profile("customer-123")
      .displayName("checkout smoke test")
      .endpoint("payments", "charge").serves("card_declined")
      .endpoint("payments", "refund").servesSequence("pending", "settled")
      .apply();
```

`apply()` is a read-modify-write: it fetches the stored profile, merges the staged
changes over it, and sends one `PUT`. The merge is necessary because the server
replaces `endpointScenarios` wholesale, so writing only the staged endpoints would
drop every selection made earlier. Ask for that wholesale replacement explicitly
with `clearScenarios()`. It is not atomic against a concurrent writer of the same
profile — the API offers no compare-and-set, and the last write wins.

Where you put `clearScenarios()` in the chain makes no difference. It records the
intent to drop the *stored* selections, and `apply()` honours that before it
composes what this handle staged, so a selection staged ahead of the call survives
it. Both of these write `card_declined` against an otherwise-emptied profile:

```java
client.profile("customer-123")
      .endpoint("payments", "charge").serves("card_declined")
      .clearScenarios()
      .apply();

client.profile("customer-123")
      .clearScenarios()
      .endpoint("payments", "charge").serves("card_declined")
      .apply();
```

Order decides one thing only: repeat a call and the later one wins — a second
selection for the same endpoint replaces the first, as does a second
`displayName()`, and `ttl(…)` and `noTtl()` replace each other.

#### Profiles expire by default

A profile the client creates [expires](../building/profiles.md#profile-expiry)
once nothing has used it for the server's `PROFILE_API_TTL_DURATION`, a day by
default. Every mocked request that resolves to it, and every write, restarts that
clock, so a profile in use stays alive. Stage `ttl(…)` to choose the duration, or
`noTtl()` for one that never expires:

```java
client.profile("customer-123")
      .ttl(Duration.ofHours(2))
      .endpoint("payments", "charge").serves("card_declined")
      .apply();

client.profile("curated-demo").noTtl().apply();
```

With neither, `apply()` sends no `ttl`: a new profile gets the server default and
an existing one keeps the expiry it has. A `ttl` must be a whole number of
minutes, from one minute to 365 days. Anything else, `Duration.ofSeconds(90)`
included, throws `IllegalArgumentException` before a request is sent. The stored
profile reports its `ttl()` and `expiresAt()`, both empty on a profile that never
expires. The [JUnit extension](junit.md) deletes the profile it hands each test,
so expiry only matters for profiles you create with the client yourself.

| Call | What it does |
| --- | --- |
| `get()` | The stored profile, or empty when none has been written under this ID. |
| `clearScenarios()` | Stages the removal of every selection the *stored* profile holds, so `apply()` writes only what this handle staged. Chain position is irrelevant. With nothing else staged, it empties the profile's selections and keeps the profile. |
| `ttl(duration)` / `noTtl()` | Stages how long the profile lives without use, or that it never expires. With neither, the server's rules apply. |
| `apply()` | Commits the staged selections and returns the stored profile. The server normalises on the way in, so what comes back may differ from what was staged. |
| `reset()` / `reset(endpoint)` | Rewinds sequence progress and resolver history. Leaves selections in place. |
| `delete()` | Removes the profile and everything keyed to it — mappings, sequence progress, resolver history, request logs. Idempotent. |

### Global mocks & the catalog

```java
client.globalMock("payments", "gateway_status").serves("outage");
client.globalMock("payments", "gateway_status").clear();

List<GlobalMockScenario> inForce = client.globalMocks();
```

Nothing is staged here, and there is no `apply()`: `serves(…)` and `clear()` each
send their request as you call it, and the change is in force the moment they
return. What `clear()` leaves in force is the endpoint's implicit default rather
than a selection of its own, and it drops that endpoint's resolver history along
with the override. A global mock is one value rather than a map to merge, so there
is nothing to read-modify-write and nothing to batch — which is why profiles need
an `apply()` and this does not.

`client.catalog()` returns the systems, endpoints, and declared scenarios the
server loaded at startup. It is fetched once and cached — the server reads its
catalog once, so within one server lifetime it cannot change. Every client-side
validation reads that cache, which is what keeps a typo from costing a round
trip. After a restart under a long-lived client, call `refreshCatalog()`.

### Request logs

```java
import com.bilalfazlani.mockserver.client.LogEntry;
import com.bilalfazlani.mockserver.client.LogSummary;

List<LogSummary> calls =
        client.logs().profile("customer-123").endpoint("charge").limit(50).fetch();

Optional<LogEntry> detail = client.logEntry(calls.get(0).logId());
```

`fetch()` returns `List<LogSummary>`; `fetchFull()` returns `List<LogEntry>` — the
same rows, with captured request and response bodies included, which is the
[`include=full`](../driving/api.md#request-logs) the API page describes. Filters
mirror the [API's query parameters](../driving/api.md#request-logs): `profile`,
`endpoint`, `errorsOnly()`, `validation(ValidationFilter)`, `logId`,
`traceId`, `since` / `before` cursors, and `limit` (clamped to 1–200 by the
server). `logId` matches a prefix and ignores case; `traceId` matches the whole
value and does not.

The search filters narrow further, the same way the
[logs page's search](../driving/ui.md#searching-the-log) does:

| Method | Keeps |
| --- | --- |
| `status(int)` | One exact status, such as `status(404)` |
| `statusClass(int)` | One class of status: `statusClass(5)` is every 5xx |
| `method(String)` | One HTTP method, in any case |
| `system(String)` | One catalog system, by slug |
| `kind(LogKind)` | Mock calls (`REQUEST`) or control actions (`ADMIN`) |
| `unmatchedOnly()` | Requests no endpoint matched |
| `scenario(String)` | Calls one scenario served. Slugs like `default` repeat across endpoints, so pair it with `endpoint` |
| `text(String)` | Entries containing the text, ignoring case, in the path, an ID, an error, or a profile key |
| `profileKey(key)` / `profileKey(namespace, key)` | Entries that captured that exact [profile key](../building/profiles.md#profile-key-mappings), or found their profile through it |

```java
// The 5xx answers `charge` gave this profile, waiting until two have landed.
List<LogSummary> failures = client.logs()
        .profile("customer-123")
        .endpoint("charge")
        .statusClass(5)
        .minCount(2)
        .waitMs(Duration.ofSeconds(2))
        .fetch();
```

Each is checked locally where it can be — a status outside 100–599, a class
outside 1–5 or a blank string throws `IllegalArgumentException` before anything
is sent. A server older than **0.22.0** ignores a search filter and returns every
entry, so pin a current image before relying on them.

`minCount(int)` and `waitMs(Duration)` are not filters, and they are the pair to
reach for when the call you are asserting on is asynchronous. They leave the rows
alone and say **when the read is answered**: the server holds the request until
that many entries match the query's other filters, and answers the moment they do
— the [awaiting-calls](../driving/api.md#awaiting-calls) rules in full, from the
builder.

```java
// Answers as soon as the third call to `charge` is recorded, or after two seconds.
List<LogSummary> rows = client.logs()
        .profile("customer-123")
        .endpoint("charge")
        .minCount(3)
        .waitMs(Duration.ofSeconds(2))
        .fetch();
```

A read that already meets the threshold does not wait at all, and a wait that runs
out answers anyway with whatever matched by then — neither is an error, which is
what makes this cheap enough to send on every pass instead of writing a polling
loop. It is the raw log path's equivalent of the JUnit DSL's
[`await`](junit.md#waiting-for-calls-made-off-the-request-thread). Each supplies
the other's default — `minCount` alone waits up to ten seconds, `waitMs` alone
waits for a single entry — so set them together. The threshold is counted
independently of `limit`, so `minCount(50).limit(10)` still answers with ten rows
once fifty have matched.

!!! warning "The client's request timeout has to outlast the wait"

    This is the one setting on the builder that deliberately makes a request slow,
    and the request is still an ordinary one. A client on its default 10-second
    request timeout answers `waitMs(Duration.ofSeconds(30))` with a
    `MockServerConnectionException` at ten seconds rather than an answer at thirty.
    Raise `MockServerClient.builder(baseUrl).requestTimeout(…)` past the longest
    wait you mean to ask for, leaving room for the round trip, or keep each wait
    comfortably under the timeout and loop for the rest of the budget.

`logEntry` returns empty when no entry has that ID — normally because it aged out
of the log's TTL window rather than because the ID was wrong.

#### What a profile save changed

Every profile save the server logs — from a test, the API or the dashboard —
records what it changed. On an `ADMIN` row, `trace().profileChanges()` lists one
`ProfileChange` per display name, endpoint pick or expiry that differs, and
`trace().profileCreated()` says whether the save created the profile.
`ProfileChange` is a sealed interface, so a `switch` reads each change with its
real type:

```java
import com.bilalfazlani.mockserver.client.ProfileChange;

for (LogSummary save : client.logs().profile("customer-123").kind(LogKind.ADMIN).fetch()) {
    for (ProfileChange change : save.trace().profileChanges()) {
        switch (change) {
            case ProfileChange.Scenario s -> System.out.println(s.endpoint() + ": " + s.from() + " -> " + s.to());
            case ProfileChange.DisplayName n -> System.out.println("name: " + n.from() + " -> " + n.to());
            case ProfileChange.Ttl t -> System.out.println("expiry: " + t.from() + " -> " + t.to());
            case ProfileChange.Unrecognized u -> System.out.println("changed " + u.field());
        }
    }
}
```

An empty `from` or `to` means "not set" on that side: no display name, no pick for
the endpoint (so it serves its default), or no expiry. A save that created the
profile has every `from` empty. A save that changed nothing writes no entry, so
`profileChanges()` is empty only on a creation that set nothing beyond the
defaults — and on every row that isn't a profile save.

### Health

`client.health()` returns normally for both the healthy `200` and the `503` that
says MongoDB is unreachable, since both carry the same body — read
`Health.healthy()` to tell them apart. This is what to poll while waiting for a
server to come up.

## Failures

| Exception | Means |
| --- | --- |
| `ClientValidationException` | Rejected locally against the cached catalog, before anything went over the wire — an unknown system, endpoint, or scenario, or an endpoint addressed as a global mock that is not one. The message names the valid alternatives. |
| `ApiErrorException` | The server answered non-2xx. Branch on `status()`, never on `error()`, whose wording changes freely. `code()` carries the [stable error code](../driving/api.md#error-codes) when the server sends one, and is empty against older servers. |
| `MockServerConnectionException` | No response at all: connection refused, a timeout, or an interrupted thread. Usually a server that is not running where the client was pointed. |
| `MockServerClientException` | The base class, and — raised directly — a response that could not be understood. Catch it to handle any interaction failure uniformly. |
| `MockServerExitedException` | Thrown by `MockServerContainer.start()`, not by the client: the server exited before it became healthy. A `ContainerLaunchException`, not a `MockServerClientException`. See [A server that cannot start](#a-server-that-cannot-start). |

## Forward compatibility

The client targets contract version `2.1.0` of the runtime-control API, which
server **0.16.0** introduced: `2.0.0` renamed the catalog's `name` fields to
`displayName` and `slug` with no aliases, and `2.1.0` added the profile `ttl`.
Above that floor the contract
[evolves additively](../driving/api.md#stability-machine-readable-spec), so the
client never rejects a response for carrying something it does not
recognise: unknown JSON properties are ignored, and an unrecognised member of a
response-side enum reads as that enum's `UNKNOWN` constant.

No accessor in the client's model returns `null`. An optional field is an
`Optional` that becomes empty, and a list or map is an immutable empty one. Read
an empty `Optional` as "the server did not record this", which is often meaningful
in itself — an untraced request has no trace ID, and a side of an exchange with no
schema has no validation result, which is a different thing from having passed.
