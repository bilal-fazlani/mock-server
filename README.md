# Mock Server

A data-driven HTTP mock server. You describe upstream endpoints as JSON files in a
`catalog/` tree — no request-handling code — and the server routes incoming requests
to canned responses. Which response a given caller gets is chosen per **profile**
(a business ID such as `customer-123`) and per **scenario** (a named outcome like
`default`, `frozen`, or `failure`), all editable from a built-in web UI. When a
scenario has to be *decided* rather than pinned, back it with a small JavaScript
resolver instead of a fixture. Any endpoint can also proxy through to a real
upstream (`real` passthrough), presenting a client certificate to upstreams that
require mutual TLS.

For JVM integration tests there is a **[Java SDK](docs/site/docs/sdk/index.md)** —
JUnit 5 and Spring Boot modules that start the server from the test run, give each
test its own profile, verify the traffic, and fail a test whose requests or
responses broke the endpoint's schema.

AI agents can drive a running server through its built-in
**[MCP server](docs/site/docs/driving/mcp.md)**: look up the catalog, flip
scenarios, manage profiles, and read the request log.

Built with [Next.js](https://nextjs.org) and MongoDB.

## Quickstart

Requirements: **Node.js 22+**. MongoDB is optional — if `MONGODB_CONNECTION_STRING`
isn't set, an in-memory MongoDB starts automatically (data is ephemeral).

```bash
# via npx
npx @bilal-fazlani/mock-server ./catalog

# or via Docker
docker run --rm -p 3000:3000 -p 4001:4001 -v "$(pwd)/catalog:/app/catalog:ro" ghcr.io/bilal-fazlani/mock-server:latest

# check a catalog without starting anything (exit 0 clean, 1 on any error)
npx @bilal-fazlani/mock-server validate ./catalog
```

Each catalog system is served on its own port, declared in its `_system.json`,
at the **root** — the example `hello-system` declares `4001`, so its endpoint
whose catalog `path` is `/hello/world` responds at
`http://localhost:4001/hello/world`. The management UI and control API are on the
admin port, at `http://localhost:3000/`. The repo has an example system
(`catalog/hello-system/`) to call and edit — the guide shows how to
[download it](https://mock-server.bilal-fazlani.com/get-started/install/#get-a-catalog-to-try).
With it serving:

```bash
curl -s -X POST http://localhost:4001/hello/world \
  -H 'content-type: application/json' \
  -d '{"customerId":"customer-123"}'
```

Full install (npx options, Docker, from-source), CI usage, the runtime-control
API, and every environment variable are documented in the
**[guide](docs/site/)** — see [Documentation](#documentation) to run it locally.

## Scripts

```bash
npm run dev               # start the dev server
npm run build             # production build
npm start                 # run the production build
npm test                  # run the test suite (Vitest)
npm run lint              # lint
npm run typecheck         # tsc --noEmit (covers tests/, which next build does not)
npm run validate:catalog  # validate this repo's catalog the way startup does
```

`validate:catalog` is the source-checkout twin of `mock-server validate`: it adds
the environment-config pass the shipped subcommand omits. See
[Validating a catalog](docs/site/docs/building/validate.md).

## Documentation

The full guide lives under [`docs/site/`](docs/site/) (built with
[Zensical](https://zensical.org)) and is the canonical source for install, Docker,
CI, configuration, and every framework feature. It's organized into **Building
mocks** (authoring the catalog), **Driving mocks** (controlling a running server
from the UI or the runtime-control API), and **Testing SDKs** (the Java SDK for
JUnit and Spring Boot). Run it locally:

```bash
cd docs/site
python3 -m venv .venv && .venv/bin/pip install zensical
.venv/bin/zensical serve
```

Start with `docs/site/docs/get-started/concepts.md` for the mental model, or
`docs/site/docs/get-started/install.md` to install and run.

The published site also serves the guide as markdown for programmatic consumers.
[`/llms.txt`](https://mock-server.bilal-fazlani.com/llms.txt) indexes every page,
[`/llms-full.txt`](https://mock-server.bilal-fazlani.com/llms-full.txt) holds the
whole guide in one file, and each page is served as `index.md` under its own URL
(for example
[`/sdk/junit/index.md`](https://mock-server.bilal-fazlani.com/sdk/junit/index.md)).
All three are generated at build time by Zensical's `llmstxt` plugin, configured
in `docs/site/zensical.toml`.
