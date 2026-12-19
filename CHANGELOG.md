# Changelog

## [0.25.0](https://github.com/bilal-fazlani/mock-server/compare/v0.24.0...v0.25.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* **logs:** the Java SDK's verify (withHeader, withQueryParam, withBodyPath) and any other reader of the log now see [REDACTED] for every credential-shaped field, not only authorization.

### Features

* **logs:** redact credentials from stored request logs ([#138](https://github.com/bilal-fazlani/mock-server/issues/138)) ([24de9de](https://github.com/bilal-fazlani/mock-server/commit/24de9dec6cbab13ab8bc975c8d99a0e91ecac8bf))

## [0.24.0](https://github.com/bilal-fazlani/mock-server/compare/v0.23.0...v0.24.0) (2026-12-18)


### ⚠ BREAKING CHANGES

* a schema issue's `path` is now a JSONPath, `$.items[0].amount` instead of `/items/0/amount`, and `$` instead of `/` for the whole body. Inside a parameter's value it reads `query/tag[1]` instead of `query/tag/1`. This applies to the `details` of a mocked 400 or 500, to `trace.validation.issues` in the log API, and to startup and `validate` errors. The API contract is now 4.0.0.

### Features

* **ui:** link to the documentation from the header and where people get stuck ([7d0d353](https://github.com/bilal-fazlani/mock-server/commit/7d0d35381da26cc8afcdcf7421a96da6e750daa4))
* **ui:** list every system on the catalog page and keep divider tabs for groups ([eb347d0](https://github.com/bilal-fazlani/mock-server/commit/eb347d0bc62912951e9caa33b18d14757d6ab786))
* **ui:** use the width of a wide screen ([0111a82](https://github.com/bilal-fazlani/mock-server/commit/0111a82c012db9f7c638f3a3042230bc0144dab4))
* write schema issue paths as jsonpath ([ccd0642](https://github.com/bilal-fazlani/mock-server/commit/ccd064209c1ceb5e3252f7ff398bb41e2e4ba14d))


### Bug Fixes

* **ui:** close a log entry even when its closing animation does not run ([dc29629](https://github.com/bilal-fazlani/mock-server/commit/dc2962966d1ebf223d5dbf51f25953b163b4eff9))

## [0.23.0](https://github.com/bilal-fazlani/mock-server/compare/v0.22.4...v0.23.0) (2026-12-18)


### Features

* **ui:** add the app bar and page card shell on the card catalog design ([fad2e39](https://github.com/bilal-fazlani/mock-server/commit/fad2e39eddb2c44503a34baedd80bd6e63595759))
* **ui:** add the code block and restyle the dialog and hover card on the card catalog design ([fa6ceb6](https://github.com/bilal-fazlani/mock-server/commit/fa6ceb606b1a798d9d8fbef46e7c2f9ba4aa15f5))
* **ui:** add the status and data primitives on the card catalog design ([d893282](https://github.com/bilal-fazlani/mock-server/commit/d893282e1ccb803b43ace24052be175d7276addf))
* **ui:** give the dashboard motion in the character of the card catalog ([8eba42e](https://github.com/bilal-fazlani/mock-server/commit/8eba42e02bbc0262982a70a091882673678a6ecf))
* **ui:** restack every screen below 720px and drop the legacy token aliases ([932a9ed](https://github.com/bilal-fazlani/mock-server/commit/932a9ed43ac0e28019020b1d9c20e043c912500f))
* **ui:** restyle the action and form primitives on the card catalog design ([01056c2](https://github.com/bilal-fazlani/mock-server/commit/01056c29b56257e6cc597a03193218d08279d8a9))
* **ui:** restyle the catalog and endpoint pages on the card catalog design ([651b126](https://github.com/bilal-fazlani/mock-server/commit/651b12624ee6b53260a5834d9b313f0c15abfad3))
* **ui:** restyle the dashboard on the card catalog tokens and IBM Plex ([7be3e9c](https://github.com/bilal-fazlani/mock-server/commit/7be3e9c5d0ea35114f93f2665f551ba0617c4334))
* **ui:** restyle the environment page on the card catalog design ([e9657c9](https://github.com/bilal-fazlani/mock-server/commit/e9657c9b46dddabfc59a8e16b30a37d1dcf9e231))
* **ui:** restyle the global mocks page on the card catalog design ([7c05487](https://github.com/bilal-fazlani/mock-server/commit/7c05487e1c5fad20652c88c499a0fd49d25eb87e))
* **ui:** restyle the open log row, profile changes and validation issues on the card catalog design ([7ff44a7](https://github.com/bilal-fazlani/mock-server/commit/7ff44a76fa599938e1cb2aaa5633fbbd66015c5c))
* **ui:** restyle the profile editor and mark stale selections on the card catalog design ([3221cb3](https://github.com/bilal-fazlani/mock-server/commit/3221cb3155091324e28376417891b8e56368bda3))
* **ui:** restyle the profiles list and new profile page on the card catalog design ([2a36ce2](https://github.com/bilal-fazlani/mock-server/commit/2a36ce2b754db88031cb96319fdd011accd71030))
* **ui:** restyle the request log list, search and closed rows on the card catalog design ([bbff6a4](https://github.com/bilal-fazlani/mock-server/commit/bbff6a4f409554bdd972e6fd3fec69582849cd2e))
* **ui:** restyle the scenario picker, sequence and endpoint block on the card catalog design ([6c40f7d](https://github.com/bilal-fazlani/mock-server/commit/6c40f7d6f5bc752553a0b7d84e4258edde1205fa))


### Bug Fixes

* **ui:** give the open log row's profile link a full-height tap area on a phone ([0ccd44f](https://github.com/bilal-fazlani/mock-server/commit/0ccd44f57706eb36d95847513f2a6dba343efbec))
* **ui:** keep step icons in a read-only sequence and leave logged bodies unmarked ([34b7ae9](https://github.com/bilal-fazlani/mock-server/commit/34b7ae9db0d695625cf27c453471b87834c5f20f))
* **ui:** leave headers out of the open log row ([9bd99aa](https://github.com/bilal-fazlani/mock-server/commit/9bd99aad07456922581355a42c2f33e21ba05dc5))
* **ui:** name field controls by their label and describe them by hint and error ([f02166b](https://github.com/bilal-fazlani/mock-server/commit/f02166b856432d8d9c6d7e0b1a4d4e404a79e076))
* **ui:** reset the code block's copy state and report only a successful copy ([eb4e5e6](https://github.com/bilal-fazlani/mock-server/commit/eb4e5e67b99810ca30adb9189fc41cc339bc65b3))
* **ui:** switch scenario mode only on a click, and read more status lines in full ([ea10ac8](https://github.com/bilal-fazlani/mock-server/commit/ea10ac8a4f343f2cea843e8c0702dda7b6e14893))
* **ui:** wrap a docked secondary action above save and stop clipping the log row's profile link ([1cda035](https://github.com/bilal-fazlani/mock-server/commit/1cda03539a90590237cb56c94451bcf4f035c023))

## [0.22.4](https://github.com/bilal-fazlani/mock-server/compare/v0.22.3...v0.22.4) (2026-12-17)


### Bug Fixes

* **profiles:** use documentdb-compatible sequence updates ([8af9480](https://github.com/bilal-fazlani/mock-server/commit/8af948015ea33a1903a02ba13f23f49d06f5360a))

## [0.22.3](https://github.com/bilal-fazlani/mock-server/compare/v0.22.2...v0.22.3) (2026-12-17)


### Bug Fixes

* **profiles:** look up a mocked request's profile without a pipeline update ([5efa5f3](https://github.com/bilal-fazlani/mock-server/commit/5efa5f3e8013cb52fe76b12062726f5c8715734a))

## [0.22.2](https://github.com/bilal-fazlani/mock-server/compare/v0.22.1...v0.22.2) (2026-12-17)


### Bug Fixes

* **ui:** load the profile list on DocumentDB ([#131](https://github.com/bilal-fazlani/mock-server/issues/131)) ([beef29c](https://github.com/bilal-fazlani/mock-server/commit/beef29cc159dd7b2559dbb55e9d8dfef2cab37b6))

## [0.22.1](https://github.com/bilal-fazlani/mock-server/compare/v0.22.0...v0.22.1) (2026-12-17)


### Bug Fixes

* **ui:** build the profile search index on DocumentDB ([#128](https://github.com/bilal-fazlani/mock-server/issues/128)) ([df57ca6](https://github.com/bilal-fazlani/mock-server/commit/df57ca60ad26c94de58462a1ebfab6178899b83c))

## [0.22.0](https://github.com/bilal-fazlani/mock-server/compare/v0.21.0...v0.22.0) (2026-12-16)


### Features

* **api:** filter logs by status, method, system, kind, free text and profile key ([4200e7c](https://github.com/bilal-fazlani/mock-server/commit/4200e7ce99526c2f5aafa3eafaffde6cac779c39))
* filter logs by the scenario that served each request ([1c02423](https://github.com/bilal-fazlani/mock-server/commit/1c02423c164ba76d7fa31ee1482ac00782d33608))
* record what each profile save changed and show it in the logs ([3eb51f0](https://github.com/bilal-fazlani/mock-server/commit/3eb51f088a916fc0557f2dda749a209e90ae6154))
* **ui:** ask before deleting a profile ([e85c89d](https://github.com/bilal-fazlani/mock-server/commit/e85c89d4cd84f278223d9653722249e5dfc36b09))
* **ui:** clear just the logs a search shows, or all of them, each with its own confirmation ([4619c11](https://github.com/bilal-fazlani/mock-server/commit/4619c11c43fb92fd2a924611f77f9cb2fd84ca3d))
* **ui:** explain each log entry's scenario on one row, with a link to change it ([91e473c](https://github.com/bilal-fazlani/mock-server/commit/91e473cbff38fdc5dd2b9f2c8d72a4bdcb7fb61c))
* **ui:** give the log table more room on wide screens and drop its duration column ([5e4a790](https://github.com/bilal-fazlani/mock-server/commit/5e4a790d4008256d6544b4fd9d21d977ec3f4a77))
* **ui:** search the profile list, count profiles and show when each was last used ([f092b6d](https://github.com/bilal-fazlani/mock-server/commit/f092b6d473df1414b5394dd7691fd5e7d09a74fd))
* **ui:** search the request log from one box and show it as a dense table ([5fd8f77](https://github.com/bilal-fazlani/mock-server/commit/5fd8f7719c59ab82d647878847eaba19e51046fe))
* **ui:** shorten the profile id row on the logs page ([abfe408](https://github.com/bilal-fazlani/mock-server/commit/abfe408843e2504363ab041f70645aa466e9fa01))
* **ui:** show captured keys as key/value pills on the logs page ([3ab7cd6](https://github.com/bilal-fazlani/mock-server/commit/3ab7cd694537c8b7e454828afa577b5d7ae3dcf3))
* **ui:** show profile keys as key from selector on the catalog page ([a226b11](https://github.com/bilal-fazlani/mock-server/commit/a226b11f88b6e3cb84ca38eb146150990f19c2aa))
* **ui:** show schema validation and errors once, as icons, without pills ([0cb6e56](https://github.com/bilal-fazlani/mock-server/commit/0cb6e5645d635f3bec718c1b37c5b770f0acb925))


### Bug Fixes

* always log creating a profile, even one that sets nothing ([a138b6e](https://github.com/bilal-fazlani/mock-server/commit/a138b6e23cce78c09e99fe4112c02dd6f8809687))
* **ui:** align the profile id label with its pills on the logs page ([0801f2a](https://github.com/bilal-fazlani/mock-server/commit/0801f2a00457647ed65c2e7cfa2597218c91aead))
* **ui:** give search boxes a clear button that matches the app ([6ce585a](https://github.com/bilal-fazlani/mock-server/commit/6ce585a31e2359cc92f2849e8a7926ca35608257))


### Performance Improvements

* **profiles:** cut mongo round trips and index the profile list ([3e23499](https://github.com/bilal-fazlani/mock-server/commit/3e23499ac482066c9fdf72ef6b4adbe23bc62bec))
* reuse faker, db handle and parsed path templates across requests ([e8916af](https://github.com/bilal-fazlani/mock-server/commit/e8916afed5ef4d77904712444c7cef3b0f8a6029))

## [0.21.0](https://github.com/bilal-fazlani/mock-server/compare/v0.20.0...v0.21.0) (2026-12-15)


### Features

* **mcp:** serve the runtime-control operations as an MCP server ([9804c90](https://github.com/bilal-fazlani/mock-server/commit/9804c90e988ba83043f344efd28a499cb1daa3c3))
* **ui:** confirm every profile save and delete on the profile list ([#123](https://github.com/bilal-fazlani/mock-server/issues/123)) ([c4245cb](https://github.com/bilal-fazlani/mock-server/commit/c4245cb7aa16230a9cab8a1974a54a1fe9d57477))
* **ui:** create several profiles at once from the new-profile page ([#119](https://github.com/bilal-fazlani/mock-server/issues/119)) ([df25ccc](https://github.com/bilal-fazlani/mock-server/commit/df25ccc48faa36d442ad1b83b6cee680b21d3e90))
* **ui:** show a deployment name badge from MOCK_ENVIRONMENT_NAME ([#121](https://github.com/bilal-fazlani/mock-server/issues/121)) ([9b9f976](https://github.com/bilal-fazlani/mock-server/commit/9b9f9764d5c112146acd76ba4e3cac159e8925d3))


### Bug Fixes

* **ui:** load every profile on the home list with infinite scroll ([#122](https://github.com/bilal-fazlani/mock-server/issues/122)) ([9ba7fc4](https://github.com/bilal-fazlani/mock-server/commit/9ba7fc41f4364b77fe2aca15a22b8e20aa1ca054))
* **ui:** rename "mock all passthrough" button to "switch passthrough to mocks" ([#120](https://github.com/bilal-fazlani/mock-server/issues/120)) ([b1ccc84](https://github.com/bilal-fazlani/mock-server/commit/b1ccc8406a287439f249ab9cc6fa6980018aba3f))

## [0.20.0](https://github.com/bilal-fazlani/mock-server/compare/v0.19.0...v0.20.0) (2026-12-03)


### Features

* **ui:** add a "mock all passthrough" button to the profile editor ([#114](https://github.com/bilal-fazlani/mock-server/issues/114)) ([4a32c8b](https://github.com/bilal-fazlani/mock-server/commit/4a32c8bac362d7a5070d25b629f9cf126e48b26f))


### Bug Fixes

* **ci:** stop metadata-action moving latest on old tags and keep the version label unprefixed ([d0b1d61](https://github.com/bilal-fazlani/mock-server/commit/d0b1d61f37933bccdbce6e7d34b7b0e62b038e9a))
* **ui:** keep node:net out of the profile form client bundle ([#115](https://github.com/bilal-fazlani/mock-server/issues/115)) ([6f81aba](https://github.com/bilal-fazlani/mock-server/commit/6f81aba2579187d4f26c7dcf378326fdf843a747))

## [0.19.0](https://github.com/bilal-fazlani/mock-server/compare/v0.18.0...v0.19.0) (2026-10-23)


### ⚠ BREAKING CHANGES

* the dashboard is served at / and every runtime-control route at /api/* instead of /ui and /ui/api/*. Update hard-coded URLs and health checks (GET /api/health); Java SDK 4.x does not work against this release.

### Features

* serve the dashboard at / and the control api at /api ([da79327](https://github.com/bilal-fazlani/mock-server/commit/da7932781683aee73f2eb7a90bb1514698daa6e9))

## [0.18.0](https://github.com/bilal-fazlani/mock-server/compare/v0.17.0...v0.18.0) (2026-10-23)


### Features

* **ui:** browse the catalog by system, showing its port and base url ([#110](https://github.com/bilal-fazlani/mock-server/issues/110)) ([866b2e7](https://github.com/bilal-fazlani/mock-server/commit/866b2e760449837fb8920d2e4fff85a3a9160028))

## [0.17.0](https://github.com/bilal-fazlani/mock-server/compare/v0.16.0...v0.17.0) (2026-10-22)


### ⚠ BREAKING CHANGES

* every _system.json must declare a "port" (1024-65535, unique, not PORT), and mocked endpoints are no longer reachable on the admin port. Hosting platforms that expose a single port can no longer serve mocked traffic.

### Features

* add UNMATCHED_ENDPOINTS to forward or reject unmatched requests ([d23e686](https://github.com/bilal-fazlani/mock-server/commit/d23e686a02e729e1c337af2179bd31997bf44190))
* **selector:** accept quoted bracket keys in body selectors ([4aa4951](https://github.com/bilal-fazlani/mock-server/commit/4aa49515ce1f4eac23fd6cbe9f2bf9c4d4430c34))
* serve each catalog system on its own port ([e06e785](https://github.com/bilal-fazlani/mock-server/commit/e06e785d0f2f734b1cee43053b74a955d97eb96b))


### Bug Fixes

* **build:** stop next tracing the whole project into the standalone output ([fc7443a](https://github.com/bilal-fazlani/mock-server/commit/fc7443ad3f989070a6d46f4a8378c4994cc66308))

## [0.16.0](https://github.com/bilal-fazlani/mock-server/compare/v0.15.0...v0.16.0) (2026-10-22)


### ⚠ BREAKING CHANGES

* a profile created through the control API without a "ttl" now expires after a day without use. Send "ttl": false to keep it, or set PROFILE_API_TTL_DURATION=off to restore the old default.
* `_system.json` `name`, a fixture's `description` and a resolver's `description` export are now `displayName`; the old keys fail the catalog load. `GET /ui/api/catalog` returns `displayName` on systems and `slug` on endpoints, and the scenario view returns `slug` and `displayName`. The OpenAPI contract is now 2.0.0.

### Features

* expire api-created profiles after a sliding ttl ([637031b](https://github.com/bilal-fazlani/mock-server/commit/637031b433dd21e88f36a7e6642ce5024be0677a))
* unify id and display-name fields across catalog, api and ui ([99016dd](https://github.com/bilal-fazlani/mock-server/commit/99016ddc8fd8b14ed3b23e3296bf72ef4a72c63e))


### Bug Fixes

* keep short-ttl profiles alive under traffic and reject oversized ttls ([98a9a91](https://github.com/bilal-fazlani/mock-server/commit/98a9a91ccbdc010da816f9d0d94a341301cff4db))
* limit profile ttls to minutes, hours or days up to 365d ([3a1e25a](https://github.com/bilal-fazlani/mock-server/commit/3a1e25a7b94c589d167745f8bd6681d92c456d42))
* restart a profile's expiry on every mocked request ([48155a8](https://github.com/bilal-fazlani/mock-server/commit/48155a81794ff64588c5a9cfa25fdc5c343ff318))
* reword api warning to pass docs version check and finish displayName rename ([6e49a37](https://github.com/bilal-fazlani/mock-server/commit/6e49a371c47ec86dd97bc2b4637758ae015600f0))

## [0.15.0](https://github.com/bilal-fazlani/mock-server/compare/v0.14.0...v0.15.0) (2026-10-09)


### Features

* **ui:** show an unusable client certificate on the global mocks and environment pages ([580aaaa](https://github.com/bilal-fazlani/mock-server/commit/580aaaab030ce9577842cb2a0d20fbda5ac58730))
* **ui:** warn on scenario pickers when a client certificate var is unset ([7a19e4b](https://github.com/bilal-fazlani/mock-server/commit/7a19e4b5899362ec40b6c0e0d45275e378ce4744))

## [0.14.0](https://github.com/bilal-fazlani/mock-server/compare/v0.13.0...v0.14.0) (2026-10-09)


### Features

* **passthrough:** present a client certificate to mTLS upstreams ([a990a54](https://github.com/bilal-fazlani/mock-server/commit/a990a54e28848105e3c97c1d0c83a96ffb2121a1))

## [0.13.0](https://github.com/bilal-fazlani/mock-server/compare/v0.12.0...v0.13.0) (2026-10-08)


### ⚠ BREAKING CHANGES

* **build:** a bare `docker run` with no catalog now exits with an error instead of serving the sample system. Mount a catalog at /app/catalog or build an image FROM this one with `COPY catalog /app/catalog`; see the install guide, which also shows how to download the sample catalog. A server with an invalid catalog or configuration now exits at boot instead of reporting healthy and answering 500.

### Bug Fixes

* **build:** stop shipping the sample catalog in the image ([3ea58e1](https://github.com/bilal-fazlani/mock-server/commit/3ea58e16599f2ab75b4610c270a2261d2151701f)), closes [#101](https://github.com/bilal-fazlani/mock-server/issues/101)
* **ci:** check out main in the docs-version sync on every trigger ([05101b9](https://github.com/bilal-fazlani/mock-server/commit/05101b90285773dadae680022e44ec1b65be0304)), closes [#99](https://github.com/bilal-fazlani/mock-server/issues/99)
* **server:** fail at startup when the catalog or configuration is invalid ([bc77544](https://github.com/bilal-fazlani/mock-server/commit/bc77544cf4c254401d72b1620fa869aa954823dd)), closes [#101](https://github.com/bilal-fazlani/mock-server/issues/101)
* **server:** treat a catalog with no systems as an error ([1c69710](https://github.com/bilal-fazlani/mock-server/commit/1c69710d6f57f4258f25d96e6fd2fb736db8f435)), closes [#101](https://github.com/bilal-fazlani/mock-server/issues/101)

## [0.12.0](https://github.com/bilal-fazlani/mock-server/compare/v0.11.0...v0.12.0) (2026-10-08)


### ⚠ BREAKING CHANGES

* **build:** /app/global-bundle.pem is no longer in the image. To keep using it, add it in a derived image and point MONGODB_CONNECTION_STRING at it with tlsCAFile=/app/global-bundle.pem; see the install guide, "Trusting a database's CA".

### Features

* **build:** keep curl in the runtime image for external health checks ([f3f3591](https://github.com/bilal-fazlani/mock-server/commit/f3f359170c6bcc929106eba7c617231098192178)), closes [#97](https://github.com/bilal-fazlani/mock-server/issues/97)
* **build:** let a build name the version it reports ([c1b2681](https://github.com/bilal-fazlani/mock-server/commit/c1b26813e521d752508b2591a754aaad1c7f2528))
* **docs:** write our own versions into the guide from one source of truth ([8b86279](https://github.com/bilal-fazlani/mock-server/commit/8b86279e7193f101c41e25d32535c58604b7b9d7)), closes [#85](https://github.com/bilal-fazlani/mock-server/issues/85)
* **server:** listen on BIND_ADDRESS instead of the platform-set HOSTNAME ([6898582](https://github.com/bilal-fazlani/mock-server/commit/6898582c6489d2c27bc97fea7b64d23260b362b1)), closes [#98](https://github.com/bilal-fazlani/mock-server/issues/98)


### Bug Fixes

* **build:** drop the AWS RDS CA bundle from the image ([b834d52](https://github.com/bilal-fazlani/mock-server/commit/b834d529b522c69265e999f4ec6e691b0888aa78)), closes [#96](https://github.com/bilal-fazlani/mock-server/issues/96)

## [0.11.0](https://github.com/bilal-fazlani/mock-server/compare/v0.10.1...v0.11.0) (2026-08-13)


### ⚠ BREAKING CHANGES

* default UNMOCKED_USERS to DEFAULT_MOCK

### Features

* default UNMOCKED_USERS to DEFAULT_MOCK ([c61f9a2](https://github.com/bilal-fazlani/mock-server/commit/c61f9a2cb802e9a3f9e5de9d4423c7ae4a91478b)), closes [#83](https://github.com/bilal-fazlani/mock-server/issues/83)

## [0.10.1](https://github.com/bilal-fazlani/mock-server/compare/v0.10.0...v0.10.1) (2026-08-13)


### Bug Fixes

* **build:** move the latest image tag with the newest release, not the trigger ([4feeec0](https://github.com/bilal-fazlani/mock-server/commit/4feeec060f8fb5625cca789809b5d70a87d545a0)), closes [#80](https://github.com/bilal-fazlani/mock-server/issues/80)
* **server:** answer every upgrade-bearing request, not just the first ([a816b5a](https://github.com/bilal-fazlani/mock-server/commit/a816b5a01f8dd7c1cdfcd721dae8ed2bb7275a74))

## [0.10.0](https://github.com/bilal-fazlani/mock-server/compare/v0.9.0...v0.10.0) (2026-08-11)


### Features

* **docs:** flatten zensical nav for machine-readable routes ([6130fcf](https://github.com/bilal-fazlani/mock-server/commit/6130fcf7f8f050ccd8c5e1129a9526fd086b065c)), closes [#76](https://github.com/bilal-fazlani/mock-server/issues/76)
* **docs:** read page descriptions and validate the docs corpus ([798b2a2](https://github.com/bilal-fazlani/mock-server/commit/798b2a22f96f284d9aa9d174669e368ce0766678)), closes [#76](https://github.com/bilal-fazlani/mock-server/issues/76)
* **docs:** render the llms.txt index from nav and descriptions ([9531539](https://github.com/bilal-fazlani/mock-server/commit/9531539e863c336047fc55e289af337c73734dd6)), closes [#76](https://github.com/bilal-fazlani/mock-server/issues/76)
* **docs:** write llms.txt and the raw markdown mirror ([f01cac4](https://github.com/bilal-fazlani/mock-server/commit/f01cac4ffff65d3b36a740d6110b6777171b4ec8)), closes [#76](https://github.com/bilal-fazlani/mock-server/issues/76)


### Bug Fixes

* **docs:** run build_llms.py inside the pipenv virtualenv ([aa7d89e](https://github.com/bilal-fazlani/mock-server/commit/aa7d89ea60d5abdbebf40a12857b88d0b13385c7)), closes [#76](https://github.com/bilal-fazlani/mock-server/issues/76)

## [0.9.0](https://github.com/bilal-fazlani/mock-server/compare/v0.8.1...v0.9.0) (2026-08-10)


### Features

* **logs:** await matching entries with minCount and waitMs ([70d563b](https://github.com/bilal-fazlani/mock-server/commit/70d563bae3425458d4ec6c5e33e439c617ed5658)), closes [#65](https://github.com/bilal-fazlani/mock-server/issues/65)
* upgrade the embedded mongodb to 8.2.6 ([cbae68e](https://github.com/bilal-fazlani/mock-server/commit/cbae68ec9ce71e5666687cb16011714d5d9ca11e))


### Bug Fixes

* **ui:** reveal "Reset resolver history" on select for global mocks ([edd79c5](https://github.com/bilal-fazlani/mock-server/commit/edd79c580c362fe590b296c752c3823db310b525)), closes [#2](https://github.com/bilal-fazlani/mock-server/issues/2)

## [0.8.1](https://github.com/bilal-fazlani/mock-server/compare/v0.8.0...v0.8.1) (2026-08-10)


### Bug Fixes

* **server:** serve requests that ask to upgrade to an unsupported protocol ([44e0bd4](https://github.com/bilal-fazlani/mock-server/commit/44e0bd4a07dbb3ef4f21daafc1a9625134971eed)), closes [#72](https://github.com/bilal-fazlani/mock-server/issues/72)
* **ui:** type the profile recent-activity feed as log summaries ([3093422](https://github.com/bilal-fazlani/mock-server/commit/3093422998d394f368432754416d146194239a9e)), closes [#67](https://github.com/bilal-fazlani/mock-server/issues/67)

## [0.8.0](https://github.com/bilal-fazlani/mock-server/compare/v0.7.0...v0.8.0) (2026-08-07)


### Features

* **catalog:** compile and validate OpenAPI request parameters ([#54](https://github.com/bilal-fazlani/mock-server/issues/54)) ([fa00665](https://github.com/bilal-fazlani/mock-server/commit/fa006652da4f9f41ada7ab0f5ed88a7b60c153d8))
* **catalog:** lint placeholders reading optional request parameters ([#55](https://github.com/bilal-fazlani/mock-server/issues/55)) ([310d760](https://github.com/bilal-fazlani/mock-server/commit/310d760a6785ff96d6d306a0b4d8f9f8390e59b1))
* **control-api:** add machine-readable codes to admin error responses ([e9d0114](https://github.com/bilal-fazlani/mock-server/commit/e9d0114009909eddddc5fe206678aa6804b25978)), closes [#62](https://github.com/bilal-fazlani/mock-server/issues/62)
* **control-api:** expose profile-id selectors and capture namespaces in the catalog projection ([1349fb8](https://github.com/bilal-fazlani/mock-server/commit/1349fb89721c023775dc396e9eca5d43e779edda)), closes [#64](https://github.com/bilal-fazlani/mock-server/issues/64)
* **control-api:** publish an openapi spec for the runtime-control api ([71d3126](https://github.com/bilal-fazlani/mock-server/commit/71d312635398821608c601e4e5790ff5f0bfce81)), closes [#61](https://github.com/bilal-fazlani/mock-server/issues/61)
* expire profile-key mappings captured for a profile that does not exist ([837b3bd](https://github.com/bilal-fazlani/mock-server/commit/837b3bd8351b410c2df7baa585ce651e24151393)), closes [#49](https://github.com/bilal-fazlani/mock-server/issues/49)
* **observability:** add include=full and traceid filter to the logs api ([a6fdd9c](https://github.com/bilal-fazlani/mock-server/commit/a6fdd9c33a5171996dd28013c2cb6b955cd3e274)), closes [#63](https://github.com/bilal-fazlani/mock-server/issues/63)
* **ui:** surface schema validation outcomes and issues in the logs view ([#56](https://github.com/bilal-fazlani/mock-server/issues/56)) ([54435b2](https://github.com/bilal-fazlani/mock-server/commit/54435b27e28bf93b519acc35d7afc8556d787142))


### Bug Fixes

* **ui:** drop the alert icon for a profile that does not exist ([c1c3e41](https://github.com/bilal-fazlani/mock-server/commit/c1c3e41f8a38284dfa41c43d4d1fd8a0605df789))

## [0.7.0](https://github.com/bilal-fazlani/mock-server/compare/v0.6.0...v0.7.0) (2026-08-05)


### Features

* **ui:** link global mock endpoints to the catalog ([#42](https://github.com/bilal-fazlani/mock-server/issues/42)) ([42b4ff5](https://github.com/bilal-fazlani/mock-server/commit/42b4ff5049389de8a84fc77d4e0efdf6635d5e36))
* **ui:** scenario summaries and response previews in the pickers ([#48](https://github.com/bilal-fazlani/mock-server/issues/48)) ([22111fd](https://github.com/bilal-fazlani/mock-server/commit/22111fdb0451c61684096bcce3a46928ce333874))
* **ui:** show the passthrough base url in the scenario chip and popup ([7f2190b](https://github.com/bilal-fazlani/mock-server/commit/7f2190b01d23b140ac24812658fccd7bffb8a434))
* **ui:** syntax-highlight json bodies in the request log detail panel ([8b269c2](https://github.com/bilal-fazlani/mock-server/commit/8b269c2ebce31a10bb8663dda3ad3035cd3dca7e))


### Bug Fixes

* **store:** share one mongo connection across next bundles ([b4f0b97](https://github.com/bilal-fazlani/mock-server/commit/b4f0b97bc872eb292495656c16a2bfd7c5c03179))
* **ui:** align the profile page header and form to the page width ([47e867b](https://github.com/bilal-fazlani/mock-server/commit/47e867b8d1f79512158221e806caa571e58704c2))
* **ui:** give json true/false/null the js keyword colour in catalog code blocks ([#43](https://github.com/bilal-fazlani/mock-server/issues/43)) ([8775b3d](https://github.com/bilal-fazlani/mock-server/commit/8775b3d09e6579a5ba99ec46583e0fb1b87488ef))
* **ui:** make the scenario modal's loading state visible ([b772c9f](https://github.com/bilal-fazlani/mock-server/commit/b772c9f10b251d47ce0a16761d6a8106d281581f))
* **ui:** show full local date-time on log rows instead of a UTC slice ([b55560c](https://github.com/bilal-fazlani/mock-server/commit/b55560c229750b3ed2be19e48e03fca005898ccb))
* **ui:** stop linking log profile ids that name no profile ([802b0e6](https://github.com/bilal-fazlani/mock-server/commit/802b0e65eb690c548bde57f4a55b0126ae699d79))
* **ui:** widen scenario response modal and fix code preview overflow ([12c8ee1](https://github.com/bilal-fazlani/mock-server/commit/12c8ee1f138ad823c29931e17a223ff8c7d5a673))
* **ui:** widen scenario response modal and fix code preview overflow ([ac84459](https://github.com/bilal-fazlani/mock-server/commit/ac844591053004370603b46ebb991dec465ff493))

## [0.6.0](https://github.com/bilal-fazlani/mock-server/compare/v0.5.0...v0.6.0) (2026-08-01)


### Features

* add a validate subcommand to the CLI ([4ce434e](https://github.com/bilal-fazlani/mock-server/commit/4ce434e29bf9bae9294a171da21ce6ce0fbda373)), closes [#40](https://github.com/bilal-fazlani/mock-server/issues/40)
* **logs:** add structured JSON console logging via MOCK_LOG_FORMAT ([4729e30](https://github.com/bilal-fazlani/mock-server/commit/4729e307e4a3561a0c29daad9790e52b201ba844)), closes [#34](https://github.com/bilal-fazlani/mock-server/issues/34)
* **observability:** record the caller's trace ID on request logs ([#41](https://github.com/bilal-fazlani/mock-server/issues/41)) ([09472e0](https://github.com/bilal-fazlani/mock-server/commit/09472e05172404d850316feae9cd4b793cd1fd99)), closes [#35](https://github.com/bilal-fazlani/mock-server/issues/35)
* **router:** warn on request schema drift during real passthrough ([1d9058d](https://github.com/bilal-fazlani/mock-server/commit/1d9058d0529fea891e0a39cfcd265d724cd22a01))
* **templating:** {{faker:module.method}} and {{pick:a:b:c}} placeholders ([#38](https://github.com/bilal-fazlani/mock-server/issues/38)) ([2db2e13](https://github.com/bilal-fazlani/mock-server/commit/2db2e1322cbc6685fcfd60f1be156a3c604b9c1b)), closes [#15](https://github.com/bilal-fazlani/mock-server/issues/15)
* **templating:** {{uuid:X}} named groups so one generated UUID can appear in several places ([1e83066](https://github.com/bilal-fazlani/mock-server/commit/1e830669afac6372ff254354db9bd3971f57e441)), closes [#36](https://github.com/bilal-fazlani/mock-server/issues/36)
* **templating:** add {{uuid}} placeholder with an injected generator ([0fedaec](https://github.com/bilal-fazlani/mock-server/commit/0fedaecba10fa6281a9d6f82c99c03b6afa4fdd5)), closes [#10](https://github.com/bilal-fazlani/mock-server/issues/10)


### Bug Fixes

* **ui:** render new-profile page per request instead of build-time prerender ([7f2440b](https://github.com/bilal-fazlani/mock-server/commit/7f2440bd635d28789fbf876934f754164dcc08df)), closes [#32](https://github.com/bilal-fazlani/mock-server/issues/32)

## [0.5.0](https://github.com/bilal-fazlani/mock-server/compare/v0.4.0...v0.5.0) (2026-07-22)


### ⚠ BREAKING CHANGES

* the named formats `date` and `time` are removed — use the patterns YYYY-MM-DD and HH:mm:ss instead. YYYYMMDD keeps working as a token pattern.

### Features

* replace now format enum with free-form date/time token patterns ([a38618c](https://github.com/bilal-fazlani/mock-server/commit/a38618caaaf1d94e93dd4c26624228e8942c823c)), closes [#30](https://github.com/bilal-fazlani/mock-server/issues/30)

## [0.4.0](https://github.com/bilal-fazlani/mock-server/compare/v0.3.0...v0.4.0) (2026-07-22)


### ⚠ BREAKING CHANGES

* rename _functions.ts to _functions.mjs and <slug>.ts resolvers to <slug>.mjs, removing type annotations; catalog load errors until the rename is done.

### Features

* add `default` fallback transform for missing placeholder values ([814b22f](https://github.com/bilal-fazlani/mock-server/commit/814b22f5ca02e8ddefbb26297af1033bda9db7d4))
* add `lower` and `trim` transforms, with symmetric empty-value handling ([97890d7](https://github.com/bilal-fazlani/mock-server/commit/97890d7b517b2978485629f686df1cdfb4c2d906))
* add `omit` transform to drop a response field when its source is absent ([84d37fe](https://github.com/bilal-fazlani/mock-server/commit/84d37fe813f6655542d27e2ef2539a4c04e0c96a))
* add header: selector for placeholders and profile selection ([4f6fc27](https://github.com/bilal-fazlani/mock-server/commit/4f6fc272ddce70cafe84bf95c380784bd71bbf24)), closes [#9](https://github.com/bilal-fazlani/mock-server/issues/9)
* **catalog:** accept now offsets in placeholder validation ([ee21ba6](https://github.com/bilal-fazlani/mock-server/commit/ee21ba671c510ff9fc05eeb95e41293adf619614))
* **catalog:** bundle OpenAPI component refs into standalone $defs ([b289cd4](https://github.com/bilal-fazlani/mock-server/commit/b289cd491b39cc3ec58eaef1b1df65a6fac632a7))
* **catalog:** load endpoint schemas from a system-level _spec file ([fdb090f](https://github.com/bilal-fazlani/mock-server/commit/fdb090f32f6e839879e84d105353d4f25da8cc03))
* **catalog:** parse system OpenAPI spec and resolve endpoint schemas ([2112e19](https://github.com/bilal-fazlani/mock-server/commit/2112e19d765e4bba6032bf5820e5ec3193539b44))
* **catalog:** surface spec load warnings at startup and in validator ([35948e3](https://github.com/bilal-fazlani/mock-server/commit/35948e39b13cd9fe896cbb84af337e0987321959))
* **fault-sim:** add delay duration parser ([3e98492](https://github.com/bilal-fazlani/mock-server/commit/3e984929b3eb89331c18b90c6df83b5c58007a3c)), closes [#16](https://github.com/bilal-fazlani/mock-server/issues/16)
* **fault-sim:** apply per-fixture response delay via injected sleep ([1f52f76](https://github.com/bilal-fazlani/mock-server/commit/1f52f76761bce2ce1ea229b791143913200eda66)), closes [#16](https://github.com/bilal-fazlani/mock-server/issues/16)
* **fault-sim:** show injected delay on the request console line ([dee368a](https://github.com/bilal-fazlani/mock-server/commit/dee368ac09c13a8697ffd400c115a56c6e38592e)), closes [#16](https://github.com/bilal-fazlani/mock-server/issues/16)
* **fault-sim:** validate fixture delay field at catalog load ([d7ad20c](https://github.com/bilal-fazlani/mock-server/commit/d7ad20c55585d3571c252f79fd7271f1d83d5b80)), closes [#16](https://github.com/bilal-fazlani/mock-server/issues/16)
* flag placeholders over schema-optional body fields with no fallback ([256d598](https://github.com/bilal-fazlani/mock-server/commit/256d5987304b636877a1ca93965fcc9c5c41756e))
* surface both retention windows on the environment page ([da069e6](https://github.com/bilal-fazlani/mock-server/commit/da069e63bab086a5d50b7e8cf91b94bbf3dd90ff)), closes [#6](https://github.com/bilal-fazlani/mock-server/issues/6)
* **template:** now offset parser and renderer module ([42b29d8](https://github.com/bilal-fazlani/mock-server/commit/42b29d80270948d9703196782ec463af9521a398))
* **template:** resolve now relative-time offsets ([6588053](https://github.com/bilal-fazlani/mock-server/commit/65880539d58c7a4d73c21b785eff2437875cf6c1))
* **templating:** add epoch, epochMillis, date, time now formats ([89681f8](https://github.com/bilal-fazlani/mock-server/commit/89681f805429e7b4c4c55f523ead6d0523c9197b)), closes [#8](https://github.com/bilal-fazlani/mock-server/issues/8)
* **templating:** add placeholder expression parser and AST ([c213d3d](https://github.com/bilal-fazlani/mock-server/commit/c213d3dd30e8e01a8e2f816df92087d10f8a7652))
* **templating:** compile user _functions in a sandboxed vm with a timeout ([3ebc000](https://github.com/bilal-fazlani/mock-server/commit/3ebc0009bc23fadb2f5096250a6e340deb141f5b))
* **templating:** discover and scope-resolve user _functions (nearest wins) ([b25c0cf](https://github.com/bilal-fazlani/mock-server/commit/b25c0cf99513aa2fd3c5bc0e8ee5d350699b39df))
* **templating:** dispatch user functions from placeholder evaluation ([ae52b22](https://github.com/bilal-fazlani/mock-server/commit/ae52b221dee9e68b8a17c451a6c4f79ee6c666b8))
* **templating:** emit raw typed value for whole-string placeholders ([#12](https://github.com/bilal-fazlani/mock-server/issues/12)) ([e6b35bd](https://github.com/bilal-fazlani/mock-server/commit/e6b35bd7a2414d6a0e4981a01ca102b1c2db62f1))
* **templating:** export MockFn type and ship a worked _functions example ([0b861ae](https://github.com/bilal-fazlani/mock-server/commit/0b861ae6aa1b0183a553717a7b0358afb9af7626))
* **templating:** let body selectors emit booleans, null, and subtrees ([743f577](https://github.com/bilal-fazlani/mock-server/commit/743f57748ee2e5e3fb824302b246f42563ab75f5)), closes [#23](https://github.com/bilal-fazlani/mock-server/issues/23) [#12](https://github.com/bilal-fazlani/mock-server/issues/12)
* **templating:** load user functions at catalog load and pass them through the request path ([bfb2f0d](https://github.com/bilal-fazlani/mock-server/commit/bfb2f0d2df1282d59d6108cff7ec7035a591edd6))
* **templating:** scope-aware validation of placeholder function calls ([18936cc](https://github.com/bilal-fazlani/mock-server/commit/18936ccf08f90ca480bb9a162378928da50f0649))
* unify author code on mjs-only — drop ts support for functions and resolvers ([c357616](https://github.com/bilal-fazlani/mock-server/commit/c357616142766239c49b96d2379e6779e5d40073)), closes [#26](https://github.com/bilal-fazlani/mock-server/issues/26)


### Bug Fixes

* **build:** download mongodb signing key to file before dearmor ([8d4ba19](https://github.com/bilal-fazlani/mock-server/commit/8d4ba19d5eb7f3fda013b9857c019616a5648294)), closes [#18](https://github.com/bilal-fazlani/mock-server/issues/18)
* expire resolver history for callers with no profile ([95f5ebb](https://github.com/bilal-fazlani/mock-server/commit/95f5ebb4332628b883c0e4a4cfb0cb4591a110ff)), closes [#6](https://github.com/bilal-fazlani/mock-server/issues/6)
* hide global endpoints from the profile create/edit form ([67fb52b](https://github.com/bilal-fazlani/mock-server/commit/67fb52b5e17a5806b7168f0764d21e465c3d0cb1)), closes [#29](https://github.com/bilal-fazlani/mock-server/issues/29)
* match project lane names case-insensitively in feature-lifecycle skill ([75f60fc](https://github.com/bilal-fazlani/mock-server/commit/75f60fc290df75c51ef408995370d8148a25daff))
* **templating:** correct type-import comment in worked example ([94b01e4](https://github.com/bilal-fazlani/mock-server/commit/94b01e4508c2b61fa8f8d0651ef16f55097e917f))
* **templating:** scope quote parsing to token starts, sync docs ([5d082ae](https://github.com/bilal-fazlani/mock-server/commit/5d082ae734c509735c8ef6abb4ac0facfa92432a))
* **templating:** surface user-function errors as placeholder 500s and define typed returns ([bc5d833](https://github.com/bilal-fazlani/mock-server/commit/bc5d8336191d32d5ed18cef13354436c44a255a2))

## [0.3.0](https://github.com/bilal-fazlani/mock-server/compare/v0.2.1...v0.3.0) (2026-07-17)


### ⚠ BREAKING CHANGES

* _dynamic.ts is no longer recognized; the dynamic scenario slug is no longer reserved or auto-injected; trace codes dynamic_* are now resolver_*; scenarioSource 'dynamic' is replaced by a trace.resolver field.

### Features

* add base shadcn form primitives ([e14a03d](https://github.com/bilal-fazlani/mock-server/commit/e14a03db7047e0258b89169b325aba614317a02f))
* add capped dynamic-history store with profile-deletion cleanup ([e43c483](https://github.com/bilal-fazlani/mock-server/commit/e43c48394a1ca6abde962c71257aa50bf9177a5b))
* add class-based dark mode via next-themes (system default) ([ce620f9](https://github.com/bilal-fazlani/mock-server/commit/ce620f90c0b6de520031fa1729c09fcb7baf0d1d))
* add dynamic scenario source and trace field to log types ([bbc0e9a](https://github.com/bilal-fazlani/mock-server/commit/bbc0e9abc7d4d98a1fe801be1c73d374259a3e8f))
* add DYNAMIC_HISTORY_LIMIT env var and environment row ([f2e0486](https://github.com/bilal-fazlani/mock-server/commit/f2e048680ccde6a3898ea7e336d049f2825b7d8c))
* add header theme toggle; convert UI header to Tailwind ([69f2383](https://github.com/bilal-fazlani/mock-server/commit/69f238385bae4ad50a2dfda5039f625797493689))
* add mock-server CLI launcher and npm package metadata ([d622aea](https://github.com/bilal-fazlani/mock-server/commit/d622aeaa4bf809960d5f25e87bff0bfc734b7869))
* add REQUEST_LOG_TTL_DURATION to configure request-log retention ([8db9859](https://github.com/bilal-fazlani/mock-server/commit/8db985910851de88d61a2ee3b96c2c26bd9d3dba))
* add reset-dynamic-history action and button on the profile page ([ed6cd38](https://github.com/bilal-fazlani/mock-server/commit/ed6cd38ebe66fec400c56d2989d002172869ed33))
* add sandboxed _dynamic.ts resolver compile/invoke module ([493e4e6](https://github.com/bilal-fazlani/mock-server/commit/493e4e62ff3432b28ccddd12ad4ac2b6dc2cd66e))
* **api:** GET /ui/api/catalog discovery endpoint ([d404c4e](https://github.com/bilal-fazlani/mock-server/commit/d404c4ea7663a229b7cca9b220645010a0990aee))
* **api:** global-mocks list/set/clear routes ([8943a63](https://github.com/bilal-fazlani/mock-server/commit/8943a63409490265a59933d3b4c90de48f6eb1b7))
* **api:** JSON scenario-selection validator ([e484ef8](https://github.com/bilal-fazlani/mock-server/commit/e484ef86ba96ec189a28b5586f92ceeb737767bc))
* **api:** profile get/put/delete routes ([fc9d5b2](https://github.com/bilal-fazlani/mock-server/commit/fc9d5b2c12550233f069157c6408d281e2ccf33f))
* **api:** profile progress-reset route ([9008144](https://github.com/bilal-fazlani/mock-server/commit/90081440e77822e044f097cbc0b52c1c816a00a8))
* badge resolver-backed scenarios and generalize reset-history button ([a0252f0](https://github.com/bilal-fazlani/mock-server/commit/a0252f08c9f547931b5884306ed344f3a1c5e795))
* bake mongod into the Docker image for the embedded fallback ([f80bf72](https://github.com/bilal-fazlani/mock-server/commit/f80bf72ba37a46b99b5e92e59b30a3a5a25ab8e5))
* carry scenario summary onto ScenarioView ([9ba8ba9](https://github.com/bilal-fazlani/mock-server/commit/9ba8ba9edbbc27db179109caadac45f2e4b82c09))
* compile _dynamic.ts resolvers at startup and expose via runtime ([b02f581](https://github.com/bilal-fazlani/mock-server/commit/b02f58192abede112713f510c92d13d16358460c))
* display app version and git sha in ui, health, and environment page ([ebcd4c1](https://github.com/bilal-fazlani/mock-server/commit/ebcd4c1d228bde0d432cbad528a7d2c8f97c7caa))
* extract optional summary export from TS resolvers ([cba5dba](https://github.com/bilal-fazlani/mock-server/commit/cba5dbaafdf3d8c25343b3b95745c5aca89ef6c3))
* fall back to embedded MongoDB when no connection string is set ([9cc5726](https://github.com/bilal-fazlani/mock-server/commit/9cc5726e20b14f723ed55a08f9e90527fd4698db))
* generalize scenarios to fixture (x.json) or resolver (x.ts) backing ([e4128a7](https://github.com/bilal-fazlani/mock-server/commit/e4128a7dcf71ea22d9fef3f3f2b73911886061a8))
* inject dynamic scenario and add dangling-scenario label helper ([e9737bb](https://github.com/bilal-fazlani/mock-server/commit/e9737bb0f5479e392b9fe7a131e002e016201aa5))
* key resolver history per scenario slug ([4d359f8](https://github.com/bilal-fazlani/mock-server/commit/4d359f820c0aa0fd8cc998aa5d600594a4ff4401))
* **logs:** add before cursor, summary projection, and single-entry fetch ([b1427e6](https://github.com/bilal-fazlani/mock-server/commit/b1427e6f98be1b96fed00b9960ee9f6d212419b2))
* **logs:** add LogSummaryView type and mapper ([93be865](https://github.com/bilal-fazlani/mock-server/commit/93be865aeadad13393f70f35b5b788738d76531a))
* **logs:** add pure list-state helpers for tail/browse/cap logic ([6e2481e](https://github.com/bilal-fazlani/mock-server/commit/6e2481e28b8ec161d465641d948bc7ad042dbd7b))
* **logs:** infinite-scroll history with tail/browse live polling ([9a8cbe4](https://github.com/bilal-fazlani/mock-server/commit/9a8cbe4516cdae1e079c1fd71964e24790d302da))
* **logs:** lazy-load request/response payloads on row expand ([b3455be](https://github.com/bilal-fazlani/mock-server/commit/b3455be29d5ff4acdd9ccaf066496461591877f1))
* parse optional summary from JSON fixtures into scenarioSummaries ([bca1c1f](https://github.com/bilal-fazlani/mock-server/commit/bca1c1f04c5a1363e81c1debb92aab6243be623a))
* patch scenarioSummaries from resolver summary export ([803aae9](https://github.com/bilal-fazlani/mock-server/commit/803aae98eaf3bf41ccb2c9d124bf1e2cd7814201))
* recognize _dynamic.ts in catalog load and reserve the dynamic slug ([5c93005](https://github.com/bilal-fazlani/mock-server/commit/5c93005a1d8bacb9ca72c171235e03f61806caa8))
* rename DYNAMIC_HISTORY_LIMIT env var to RESOLVER_HISTORY_LIMIT ([09c1597](https://github.com/bilal-fazlani/mock-server/commit/09c1597896ebe38fa55fbf6085b6ca98b5c9758a))
* render scenario summary under the friendly name ([3501ee4](https://github.com/bilal-fazlani/mock-server/commit/3501ee45446674d0764c80666126a19a28859bbd))
* reset UI and deletion cleanup for global-mock dynamic history ([f0e97d1](https://github.com/bilal-fazlani/mock-server/commit/f0e97d18bb75e044a654d15c75a792e6bf69e496))
* resolve catalog dir from CATALOG_PATH env ([413830b](https://github.com/bilal-fazlani/mock-server/commit/413830b86b61c1f3647eb8d888e0ff19750de69a))
* resolver description export and slug-addressed resolver files ([e0a4118](https://github.com/bilal-fazlani/mock-server/commit/e0a41183d1bb3d155a02f1028b8e89263793dd45))
* run _dynamic.ts resolver and rewrite scenario slug in the router ([e8272a6](https://github.com/bilal-fazlani/mock-server/commit/e8272a6e6a67fc4f132542f6409e021bbe51a554))
* show a dynamic scenario card on the catalog endpoint page ([ba76042](https://github.com/bilal-fazlani/mock-server/commit/ba76042045223b558a398e74d7843d1fa26a63c2))
* show dangling scenario pins as disabled unavailable options ([2c4dcff](https://github.com/bilal-fazlani/mock-server/commit/2c4dcff82a61301283164d579be4cf5244cedf60))
* show highlighted resolver source and fixture json on catalog page ([fe6b041](https://github.com/bilal-fazlani/mock-server/commit/fe6b041f16ab0029e157a75d45ac4ffaf856fb61))
* show resolver picked-vs-returned scenario in request logs ([f0cbfdd](https://github.com/bilal-fazlani/mock-server/commit/f0cbfddb40649b6c770fd87b2aff3ea8fe1c5c3b))
* validate resolver-backed scenario rules at startup ([8572aba](https://github.com/bilal-fazlani/mock-server/commit/8572aba74745c940b148abc80b9deb5e4783f210))


### Bug Fixes

* add dark: variants so custom overrides beat shadcn primitives' baked-in dark classes ([e47158d](https://github.com/bilal-fazlani/mock-server/commit/e47158d1b08fbc2e2c37a1ae6cefb98d7e6afd9e))
* classify resolver timeouts by error code, not message text ([ab4aec2](https://github.com/bilal-fazlani/mock-server/commit/ab4aec2d527c4200fe548989ce95c87994422a50))
* contain long request-log payload lines in a scrollable block ([0df8365](https://github.com/bilal-fazlani/mock-server/commit/0df83652eaa84a9d655f36a7b3a4779c6a9f47ca))
* correct method badge gray and schema icon size ([fe64ea2](https://github.com/bilal-fazlani/mock-server/commit/fe64ea21774f2f48eeb3e6e92e40f7b3ec1b41f4))
* exclude removed-catalog endpoints from the profile Save guard ([97c7f95](https://github.com/bilal-fazlani/mock-server/commit/97c7f950da6e728155063be26e3e282e69d707e6))
* harden dynamic resolver against dev compile errors, input mutation, and missing CLI check ([048b803](https://github.com/bilal-fazlani/mock-server/commit/048b80385c636842ceb8b9394226b8db8836e6c9))
* highlight only the fixture body on the catalog card ([041466b](https://github.com/bilal-fazlani/mock-server/commit/041466bd8b3031a4b3d15d9a5926766e03d298ad))
* include ScenarioPicker.tsx Tailwind rewrite in prior commit ([80c66fb](https://github.com/bilal-fazlani/mock-server/commit/80c66fbc5b17c98fb95cf77e4db131b0faa16691))
* keep standalone bundle lean (exclude non-runtime files from tracing) ([ec05259](https://github.com/bilal-fazlani/mock-server/commit/ec052592d06f887552d672fcefdc15cfd1283520))
* **logs:** bound pending buffer and guard stale poll/loadOlder responses ([6c13e72](https://github.com/bilal-fazlani/mock-server/commit/6c13e72516c9d6d7ae7940229604b3ef2cdbb748))
* **logs:** keep log rows at natural height in the scroll container ([574bbe9](https://github.com/bilal-fazlani/mock-server/commit/574bbe99173f0e4b484cd1fd2cd537a15e575188))
* make shadcn Button variants explicit so base button styles don't leak ([28f34fb](https://github.com/bilal-fazlani/mock-server/commit/28f34fb8632b2f880554bf8f96e814d630c5706f))
* make stale detection dynamic-aware and block save on unresolved stale pins ([454b078](https://github.com/bilal-fazlani/mock-server/commit/454b0780171515cb82917dccd2602e7fbccb84ae))
* mark esbuild as a server-external package for Next/Turbopack ([eb5138b](https://github.com/bilal-fazlani/mock-server/commit/eb5138b545c8095c68b56f3dd398f0430ec43e08))
* match Docker build libc to runtime and harden runner image ([52dba9a](https://github.com/bilal-fazlani/mock-server/commit/52dba9a714fbae8396cbf3f15cda2173753df4f2))
* materialize standalone symlinks so the packed tarball is self-contained; propagate signal exit codes ([e7bc7b0](https://github.com/bilal-fazlani/mock-server/commit/e7bc7b00949eb7bf9b0a8969538e98c1697cb92d))
* pin npm 11 wherever npm ci runs to match lockfile's npm major ([0c5765c](https://github.com/bilal-fazlani/mock-server/commit/0c5765cd362cc02d83f19d1b870d3dbda7410078))
* reconcile stale dynamicHistory index on upgrade ([be3731f](https://github.com/bilal-fazlani/mock-server/commit/be3731f9926b8026792a3d5e89db2488106e516d))
* regenerate package-lock.json on linux to fix npm ci EBADPLATFORM ([e56e4c1](https://github.com/bilal-fazlani/mock-server/commit/e56e4c1fb97a28e826e2b8cf4984112e17d6797e))
* regenerate package-lock.json so npm ci resolves all esbuild platform deps ([da3557f](https://github.com/bilal-fazlani/mock-server/commit/da3557f64b8915b489ce9f9336639b61342eea55))
* reset embedded-mongo singleton on boot failure so it retries ([cf38193](https://github.com/bilal-fazlani/mock-server/commit/cf3819303c8b60b36501c16d6597d3281288703b))
* **scenarios:** allow setting dynamic on resolver-backed endpoints ([3511bd7](https://github.com/bilal-fazlani/mock-server/commit/3511bd7628f98669aaf51dd6300e237ca5d36c64)), closes [#1](https://github.com/bilal-fazlani/mock-server/issues/1)
* show global reset-resolver-history button for implicit resolver-backed default ([f587952](https://github.com/bilal-fazlani/mock-server/commit/f5879526790694eed095f2910f61a3c27c3f65a9))
* suppress hover underline on shadcn Button (base a:hover leaked onto asChild link buttons) ([955dc34](https://github.com/bilal-fazlani/mock-server/commit/955dc344990562a623ad476bfc9265b205112045))
* tolerate a single trailing slash in path templates ([8fcedaf](https://github.com/bilal-fazlani/mock-server/commit/8fcedaf2e5b29b3027da9483ca2bc781b1a81956))
* tolerate a single trailing slash in path templates ([07641e3](https://github.com/bilal-fazlani/mock-server/commit/07641e3b64598c7c88acb8efa05b65aae6f7faec))
* wrap base element styles in [@layer](https://github.com/layer) base so Tailwind utilities win ([4ccafc9](https://github.com/bilal-fazlani/mock-server/commit/4ccafc92842d0db471871c9155de9d8451b84815))


### Performance Improvements

* index requestLogs { ts:-1, logId:-1 } to fix slow first logs load ([120cad6](https://github.com/bilal-fazlani/mock-server/commit/120cad63b408a22b5428be5c1f8304b3189b133f))

## [0.2.1](https://github.com/bilal-fazlani/mock-server/compare/mock-server-v0.2.0...mock-server-v0.2.1) (2026-07-16)


### Bug Fixes

* regenerate package-lock.json on linux to fix npm ci EBADPLATFORM ([e56e4c1](https://github.com/bilal-fazlani/mock-server/commit/e56e4c1fb97a28e826e2b8cf4984112e17d6797e))
* regenerate package-lock.json so npm ci resolves all esbuild platform deps ([da3557f](https://github.com/bilal-fazlani/mock-server/commit/da3557f64b8915b489ce9f9336639b61342eea55))

## [0.2.0](https://github.com/bilal-fazlani/mock-server/compare/mock-server-v0.1.0...mock-server-v0.2.0) (2026-07-16)


### Features

* add base shadcn form primitives ([e14a03d](https://github.com/bilal-fazlani/mock-server/commit/e14a03db7047e0258b89169b325aba614317a02f))
* add capped dynamic-history store with profile-deletion cleanup ([e43c483](https://github.com/bilal-fazlani/mock-server/commit/e43c48394a1ca6abde962c71257aa50bf9177a5b))
* add class-based dark mode via next-themes (system default) ([ce620f9](https://github.com/bilal-fazlani/mock-server/commit/ce620f90c0b6de520031fa1729c09fcb7baf0d1d))
* add dynamic scenario source and trace field to log types ([bbc0e9a](https://github.com/bilal-fazlani/mock-server/commit/bbc0e9abc7d4d98a1fe801be1c73d374259a3e8f))
* add DYNAMIC_HISTORY_LIMIT env var and environment row ([f2e0486](https://github.com/bilal-fazlani/mock-server/commit/f2e048680ccde6a3898ea7e336d049f2825b7d8c))
* add header theme toggle; convert UI header to Tailwind ([69f2383](https://github.com/bilal-fazlani/mock-server/commit/69f238385bae4ad50a2dfda5039f625797493689))
* add mock-server CLI launcher and npm package metadata ([d622aea](https://github.com/bilal-fazlani/mock-server/commit/d622aeaa4bf809960d5f25e87bff0bfc734b7869))
* add reset-dynamic-history action and button on the profile page ([ed6cd38](https://github.com/bilal-fazlani/mock-server/commit/ed6cd38ebe66fec400c56d2989d002172869ed33))
* add sandboxed _dynamic.ts resolver compile/invoke module ([493e4e6](https://github.com/bilal-fazlani/mock-server/commit/493e4e62ff3432b28ccddd12ad4ac2b6dc2cd66e))
* **api:** GET /ui/api/catalog discovery endpoint ([d404c4e](https://github.com/bilal-fazlani/mock-server/commit/d404c4ea7663a229b7cca9b220645010a0990aee))
* **api:** global-mocks list/set/clear routes ([8943a63](https://github.com/bilal-fazlani/mock-server/commit/8943a63409490265a59933d3b4c90de48f6eb1b7))
* **api:** JSON scenario-selection validator ([e484ef8](https://github.com/bilal-fazlani/mock-server/commit/e484ef86ba96ec189a28b5586f92ceeb737767bc))
* **api:** profile get/put/delete routes ([fc9d5b2](https://github.com/bilal-fazlani/mock-server/commit/fc9d5b2c12550233f069157c6408d281e2ccf33f))
* **api:** profile progress-reset route ([9008144](https://github.com/bilal-fazlani/mock-server/commit/90081440e77822e044f097cbc0b52c1c816a00a8))
* bake mongod into the Docker image for the embedded fallback ([f80bf72](https://github.com/bilal-fazlani/mock-server/commit/f80bf72ba37a46b99b5e92e59b30a3a5a25ab8e5))
* compile _dynamic.ts resolvers at startup and expose via runtime ([b02f581](https://github.com/bilal-fazlani/mock-server/commit/b02f58192abede112713f510c92d13d16358460c))
* fall back to embedded MongoDB when no connection string is set ([9cc5726](https://github.com/bilal-fazlani/mock-server/commit/9cc5726e20b14f723ed55a08f9e90527fd4698db))
* inject dynamic scenario and add dangling-scenario label helper ([e9737bb](https://github.com/bilal-fazlani/mock-server/commit/e9737bb0f5479e392b9fe7a131e002e016201aa5))
* **logs:** add before cursor, summary projection, and single-entry fetch ([b1427e6](https://github.com/bilal-fazlani/mock-server/commit/b1427e6f98be1b96fed00b9960ee9f6d212419b2))
* **logs:** add LogSummaryView type and mapper ([93be865](https://github.com/bilal-fazlani/mock-server/commit/93be865aeadad13393f70f35b5b788738d76531a))
* **logs:** add pure list-state helpers for tail/browse/cap logic ([6e2481e](https://github.com/bilal-fazlani/mock-server/commit/6e2481e28b8ec161d465641d948bc7ad042dbd7b))
* **logs:** infinite-scroll history with tail/browse live polling ([9a8cbe4](https://github.com/bilal-fazlani/mock-server/commit/9a8cbe4516cdae1e079c1fd71964e24790d302da))
* **logs:** lazy-load request/response payloads on row expand ([b3455be](https://github.com/bilal-fazlani/mock-server/commit/b3455be29d5ff4acdd9ccaf066496461591877f1))
* recognize _dynamic.ts in catalog load and reserve the dynamic slug ([5c93005](https://github.com/bilal-fazlani/mock-server/commit/5c93005a1d8bacb9ca72c171235e03f61806caa8))
* reset UI and deletion cleanup for global-mock dynamic history ([f0e97d1](https://github.com/bilal-fazlani/mock-server/commit/f0e97d18bb75e044a654d15c75a792e6bf69e496))
* resolve catalog dir from CATALOG_PATH env ([413830b](https://github.com/bilal-fazlani/mock-server/commit/413830b86b61c1f3647eb8d888e0ff19750de69a))
* run _dynamic.ts resolver and rewrite scenario slug in the router ([e8272a6](https://github.com/bilal-fazlani/mock-server/commit/e8272a6e6a67fc4f132542f6409e021bbe51a554))
* show a dynamic scenario card on the catalog endpoint page ([ba76042](https://github.com/bilal-fazlani/mock-server/commit/ba76042045223b558a398e74d7843d1fa26a63c2))
* show dangling scenario pins as disabled unavailable options ([2c4dcff](https://github.com/bilal-fazlani/mock-server/commit/2c4dcff82a61301283164d579be4cf5244cedf60))


### Bug Fixes

* add dark: variants so custom overrides beat shadcn primitives' baked-in dark classes ([e47158d](https://github.com/bilal-fazlani/mock-server/commit/e47158d1b08fbc2e2c37a1ae6cefb98d7e6afd9e))
* classify resolver timeouts by error code, not message text ([ab4aec2](https://github.com/bilal-fazlani/mock-server/commit/ab4aec2d527c4200fe548989ce95c87994422a50))
* correct method badge gray and schema icon size ([fe64ea2](https://github.com/bilal-fazlani/mock-server/commit/fe64ea21774f2f48eeb3e6e92e40f7b3ec1b41f4))
* exclude removed-catalog endpoints from the profile Save guard ([97c7f95](https://github.com/bilal-fazlani/mock-server/commit/97c7f950da6e728155063be26e3e282e69d707e6))
* harden dynamic resolver against dev compile errors, input mutation, and missing CLI check ([048b803](https://github.com/bilal-fazlani/mock-server/commit/048b80385c636842ceb8b9394226b8db8836e6c9))
* include ScenarioPicker.tsx Tailwind rewrite in prior commit ([80c66fb](https://github.com/bilal-fazlani/mock-server/commit/80c66fbc5b17c98fb95cf77e4db131b0faa16691))
* keep standalone bundle lean (exclude non-runtime files from tracing) ([ec05259](https://github.com/bilal-fazlani/mock-server/commit/ec052592d06f887552d672fcefdc15cfd1283520))
* **logs:** bound pending buffer and guard stale poll/loadOlder responses ([6c13e72](https://github.com/bilal-fazlani/mock-server/commit/6c13e72516c9d6d7ae7940229604b3ef2cdbb748))
* **logs:** keep log rows at natural height in the scroll container ([574bbe9](https://github.com/bilal-fazlani/mock-server/commit/574bbe99173f0e4b484cd1fd2cd537a15e575188))
* make shadcn Button variants explicit so base button styles don't leak ([28f34fb](https://github.com/bilal-fazlani/mock-server/commit/28f34fb8632b2f880554bf8f96e814d630c5706f))
* make stale detection dynamic-aware and block save on unresolved stale pins ([454b078](https://github.com/bilal-fazlani/mock-server/commit/454b0780171515cb82917dccd2602e7fbccb84ae))
* mark esbuild as a server-external package for Next/Turbopack ([eb5138b](https://github.com/bilal-fazlani/mock-server/commit/eb5138b545c8095c68b56f3dd398f0430ec43e08))
* match Docker build libc to runtime and harden runner image ([52dba9a](https://github.com/bilal-fazlani/mock-server/commit/52dba9a714fbae8396cbf3f15cda2173753df4f2))
* materialize standalone symlinks so the packed tarball is self-contained; propagate signal exit codes ([e7bc7b0](https://github.com/bilal-fazlani/mock-server/commit/e7bc7b00949eb7bf9b0a8969538e98c1697cb92d))
* reset embedded-mongo singleton on boot failure so it retries ([cf38193](https://github.com/bilal-fazlani/mock-server/commit/cf3819303c8b60b36501c16d6597d3281288703b))
* **scenarios:** allow setting dynamic on resolver-backed endpoints ([3511bd7](https://github.com/bilal-fazlani/mock-server/commit/3511bd7628f98669aaf51dd6300e237ca5d36c64)), closes [#1](https://github.com/bilal-fazlani/mock-server/issues/1)
* suppress hover underline on shadcn Button (base a:hover leaked onto asChild link buttons) ([955dc34](https://github.com/bilal-fazlani/mock-server/commit/955dc344990562a623ad476bfc9265b205112045))
* wrap base element styles in [@layer](https://github.com/layer) base so Tailwind utilities win ([4ccafc9](https://github.com/bilal-fazlani/mock-server/commit/4ccafc92842d0db471871c9155de9d8451b84815))
