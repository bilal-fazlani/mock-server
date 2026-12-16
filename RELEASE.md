# Releasing

Releases are automated with [release-please](https://github.com/googleapis/release-please).
You do **not** bump versions, write changelogs, tag, or draft releases by hand — you write
[Conventional Commits](https://www.conventionalcommits.org) (see [AGENTS.md](AGENTS.md)) and
**merge a bot-maintained PR** when you want to ship.

Two artifacts publish from every release, in lockstep:

| Artifact | Registry | Workflow |
| --- | --- | --- |
| npm package `@bilal-fazlani/mock-server` | npmjs.com | [`publish-npm.yml`](.github/workflows/publish-npm.yml) |
| Container image `ghcr.io/bilal-fazlani/mock-server` | GitHub Container Registry | [`publish-image.yml`](.github/workflows/publish-image.yml) |

## How it works

1. You merge normal PRs to `main` with Conventional Commit messages/titles (`feat:`, `fix:`, …).
2. [`release-please.yml`](.github/workflows/release-please.yml) runs on each push to `main` and
   maintains a standing **release PR** titled like `chore(main): release 0.2.0 [skip netlify]`. That PR bumps
   `package.json`, updates `CHANGELOG.md`, and drafts the notes — all computed from the commits
   since the last release. It auto-updates as more work lands.
3. When you're ready to ship, **merge the release PR.** release-please tags `vX.Y.Z` and creates
   the GitHub Release. Keep the generated title intact. For a squash merge, make sure the
   commit subject includes `[skip netlify]` so Netlify skips the release commit on `main`.
4. Publishing the Release triggers both publish workflows → npm + the multi-arch image go out,
   tagged with the same version. [Docs sync](.github/workflows/sync-docs-versions.yml) also
   runs on publication. Its separate `docs:` commit has no skip marker, so changes under
   `docs/site/` still trigger a build through the existing [Netlify ignore rule](netlify.toml).

`package.json`, the git tag, npm, and the image tags all derive from one computed version, so
they can never drift apart.

## One-time setup

- [x] **npm trusted publisher** — on npmjs.com, `@bilal-fazlani/mock-server` → Settings →
      Trusted Publisher: GitHub Actions, repository `bilal-fazlani/mock-server`, workflow
      `publish-npm.yml`. `publish-npm.yml` authenticates through GitHub's OIDC token
      (`id-token: write`), so there is no npm token to rotate. It replaced the `NPM_TOKEN` secret
      after that token hit npm's 90-day cap on write tokens and 0.16.0 failed to publish with a
      `404` on `PUT`.
- [x] **`RELEASE_PLEASE_TOKEN` secret** — **required for automation to publish anything.**
      A Release created with the default `GITHUB_TOKEN` does **not** trigger other workflows
      (GitHub blocks `GITHUB_TOKEN`-initiated events from starting new runs), so the publish
      workflows would never fire. release-please therefore runs with a token that *can* trigger
      them. *(done — a fine-grained PAT scoped to this repo with **Contents: read & write** and
      **Pull requests: read & write**, added 2026-08-06.)*
    - It **expires.** When publishes stop firing, check this before anything else — the
      Troubleshooting section below describes exactly that failure.
    - Zero-maintenance alternative, if renewing it gets old: a **GitHub App** token via
      `actions/create-github-app-token` (no expiry), swapped into `release-please.yml`.
- [x] **ghcr visibility** — the image package is public, so anonymous `docker pull` works with no
      login. *(done — verified with an anonymous pull.)*

## Versioning (all automatic, from commit types)

| Commits since last release | Next version |
| --- | --- |
| only `fix:` / `perf:` | patch (`0.1.0` → `0.1.1`) |
| any `feat:` | minor (`0.1.0` → `0.2.0`) |
| breaking (`feat!:` or `BREAKING CHANGE:`) | pre-1.0: minor; post-1.0: major |
| only `docs:` / `chore:` / `ci:` / `refactor:` / `test:` | no release PR is opened |

Pre-1.0 behavior is set in [`release-please-config.json`](release-please-config.json)
(`bump-minor-pre-major: true`), so breaking changes stay in `0.x` until you deliberately go 1.0.

**Force a specific version** (e.g. the first stable `1.0.0`): add a `Release-As: 1.0.0` footer to
a commit — release-please writes it into `package.json` and tags it. Never edit the version by hand.

> **First release:** with no prior release tag, the first release PR summarizes recent history and
> may be large — review/trim it before merging. This is the moment to cut `1.0.0` if you're ready
> (`Release-As: 1.0.0`); otherwise it starts from the `0.1.0` baseline in
> [`.release-please-manifest.json`](.release-please-manifest.json).

## Where release notes live

release-please writes them for you into `CHANGELOG.md` and the GitHub Release body, grouped by
type (Features, Bug Fixes, …). To adjust wording before shipping, **edit the release PR**
(`CHANGELOG.md` or the PR body) before merging — it's a normal PR.

## Prereleases

- Marking the GitHub Release as a pre-release skips the `latest` and major **image** tags (the
  image still gets its `X.Y.Z` and `X.Y` tags).
- `publish-npm.yml` publishes a prerelease under the `next` dist-tag, so npm `latest` stays put.

## Backports

Every release workflow decides "is this the highest release?" with one script,
[`.github/scripts/release-order.sh`](.github/scripts/release-order.sh): a semver comparison of the
tag against every published, non-prerelease release (never creation order). A release that is
**not** the highest — say `v0.16.1` after `v0.19.0` — moves none of the things users follow:

| Artifact | Highest release | Backport |
| --- | --- | --- |
| image `X.Y.Z`, `X.Y` | moved | moved (`0.16` is correctly the newest 0.16) |
| image `latest`, `X` | moved | **not moved** |
| npm dist-tag | `latest` | `<major>.<minor>-backport`, e.g. `0.16-backport` |
| docs' `server` version | follows it | **unchanged** (highest semver release) |
| GitHub "Latest" badge | on it | **kept on the highest** (`sync-docs-versions.yml` re-pins it) |

To ship a backport:

1. Branch from the tag: `git switch -c release-0.16.x v0.16.0`.
2. Cherry-pick the fix, plus the workflow files if the tag predates this mechanism
   (`.github/workflows/publish-*.yml`, `sync-docs-versions.yml`, `.github/scripts/release-order.sh`).
3. Bump `package.json` and `CHANGELOG.md` to `0.16.1` (release-please only tracks `main`, so
   this is the one place a version is edited by hand), commit, and push the branch.
4. Create and publish the GitHub Release `v0.16.1` targeting that branch. Use the UI or
   `gh release create v0.16.1 --target release-0.16.x --latest=false --notes-file …`.
5. Check the run summaries: `latest` and the major tag did not move, and
   `npm view @bilal-fazlani/mock-server dist-tags` shows `latest` unchanged and `0.16-backport`
   on `0.16.1`. Users opt in with `npx @bilal-fazlani/mock-server@0.16-backport`.

## Re-running a failed publish

Both publish workflows also support `workflow_dispatch`. Re-run against the tag ref:

```bash
gh workflow run publish-npm.yml   --ref vX.Y.Z
gh workflow run publish-image.yml --ref vX.Y.Z
```

A run against the tag ref uses the workflow **as it was at that tag**. When the image
publish failed because of the workflow itself — and was fixed on `main` afterwards — run
`main`'s workflow and name the tag instead. It builds the tagged source under that tag's
version, so npm and the image stay on the same number:

```bash
gh workflow run publish-image.yml --ref main -f tag=vX.Y.Z
```

`publish-image.yml` moves the `latest` and major image tags only when the tag it is building
**is** the highest non-prerelease release, so re-running an old tag republishes that version's own tags
without dragging `latest` backwards. Each run states in its job summary which tag it
published and whether `latest` moved and why. It refuses to run without a tag — neither a
`tag` input nor a tag ref — since every image tag is derived from it and there would be
nothing to push.

`publish-image.yml` signs in to Docker Hub with the `DOCKERHUB_USERNAME` and
`DOCKERHUB_TOKEN` repository secrets (a read-only public token is enough) before pulling
its builder and base images; GitHub's shared runners are otherwise rate-limited.

npm rejects re-publishing an existing version — to redo a broken `X.Y.Z` you must release a new
version. (You can also always cut a release the fully-manual way by tagging and publishing a
GitHub Release yourself; the publish workflows key off `release: published` either way.)

## Verifying a release

```bash
npm view @bilal-fazlani/mock-server version
npx @bilal-fazlani/mock-server ./catalog                       # boots on embedded Mongo, no deps

docker run --rm -p 3000:3000 ghcr.io/bilal-fazlani/mock-server:X.Y.Z
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

**First release, extra check:** the `linux/amd64` image is built on a native amd64 runner in CI but hasn't
been run by hand — after the first release, `docker run --platform linux/amd64 …` and confirm the
embedded `mongod` launches (log shows the embedded-Mongo notice and serves a request).

## Troubleshooting

- **Release PR is created and merged, but nothing publishes** — the classic symptom of a missing
  or wrong `RELEASE_PLEASE_TOKEN`: the Release was created with `GITHUB_TOKEN` and couldn't trigger
  the publish workflows. Fix the secret, then re-run the publish workflows via `workflow_dispatch`
  against the tag.
- **No release PR appears** — there are no releasing commits since the last release (only
  `docs:`/`chore:`/etc.), or a commit message isn't valid Conventional Commits.
- **npm publish fails `403`/`EEXIST`** — version already published.
- **npm publish fails `404` on `PUT`** — npm didn't accept the run's identity: the trusted
  publisher on npmjs.com is missing, or names a different repository or workflow file than the
  one that ran (renaming `publish-npm.yml` breaks it).
- **Provenance error** — `publish-npm.yml` needs `id-token: write` (present) and `package.json`
  needs a `repository` field (present); provenance requires a public repo.
- **Wrong/missing image tags (e.g. no `latest`)** — the Release was marked pre-release, the tag
  isn't valid `vX.Y.Z` SemVer, or the run built a tag that is not the highest release. The run's
  job summary says which. Before #80, a `workflow_dispatch` re-publish skipped `latest`
  unconditionally and said nothing, which left `latest` on 0.9.0 for the whole 0.10.0 line —
  check the summary rather than assuming a green run moved it.
