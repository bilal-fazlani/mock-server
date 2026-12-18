---
title: Mock APIs with a convention-based file tree
template: home.html
hide:
  - navigation
  - toc
  - footer
description: "One directory per system, one per endpoint, one file per scenario. The server reads the catalog and serves it, with no request-handling code."
---

# Mock Server

Mock Server mocks an upstream HTTP service from a folder: one directory per
system, one per endpoint, one file per scenario. The server reads the
`catalog/` tree and serves it, with no request-handling code.

```bash
npx @bilal-fazlani/mock-server ./catalog
```

Switch which scenario each caller receives from [the dashboard](driving/ui.md),
the [runtime-control API](driving/api.md), an AI agent over
[MCP](driving/mcp.md), or JUnit and Spring Boot tests through the
[Testing SDKs](sdk/index.md).

Start with [Concepts](get-started/concepts.md) for the mental model, then
[Install & run](get-started/install.md) and
[Your first mock endpoint](get-started/first-mock.md).
