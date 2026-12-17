---
title: Releasing the toolkit to GitHub Packages
description: How a maintainer publishes @open-kitty/doc-toolkit and @open-kitty/doc-kitty-mcp to the GitHub Packages npm registry by pushing a version tag, and why it needs no publish secret.
doc_status: active
updated: 2026-12-17T00:00:00Z
type: Operations
kind: How-To
authors:
  - human:stijn
tags: [release, github-packages, ops, github-actions]
related:
  - ops/ci-cd
  - guides/consumer-setup
---

# Releasing the toolkit to GitHub Packages

For a maintainer. Two packages are published to the **GitHub Packages npm
registry** (`npm.pkg.github.com`) by the release workflow,
`.github/workflows/release.yml`, when you push a `v<version>` tag:

| Package | Source | What it is |
| --- | --- | --- |
| `@open-kitty/doc-toolkit` | `src/` | The toolkit library. |
| `@open-kitty/doc-kitty-mcp` | `mcp/` | The generic MCP server; installs the `doc-kitty-mcp` bin. |

Both carry the same version, so one tag releases both (#408). This page covers the one-time setup and the steps for each release.

## Why GitHub Packages, and what it costs

The package is distributed through GitHub Packages rather than the public npm
registry. The trade-off:

- **Publishing needs no external secret.** The workflow authenticates with the
  run's built-in `GITHUB_TOKEN`, scoped by `permissions: packages: write` on the
  `publish` job only. There is no `NPM_TOKEN` to create or rotate.
- **Installing needs a token.** GitHub Packages does not serve npm packages
  anonymously, even public ones. Every consumer — and every CI job — authenticates
  with a GitHub token that has `read:packages`. Because the package is public
  (see [Package visibility](#package-visibility)), any such token works, not only
  one with access to this repository. The
  [consumer setup guide](/guides/consumer-setup/) covers the `.npmrc` they need.

GitHub's own reference is
[Working with the npm registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry).

## One-time setup

1. **Scope matches the owner.** GitHub Packages requires the package scope to
   match the repository owner, and the `repository` field in `src/package.json`
   to point at this repository — both link the package to `open-kitty/doc-kitty`
   and let it inherit the repo's visibility and permissions. `@open-kitty` matches
   since 0.8.2; up to 0.8.1 the package was `@spec-kitty/doc-toolkit`, under the
   repository's former owner. Change the scope and the `repository` field together
   if the repository moves again.
2. **No publish secret.** Nothing to add. `GITHUB_TOKEN` is injected into every
   run; the workflow widens it to `packages: write` for the `publish` job alone,
   and fork PRs never trigger the release workflow.
3. **Set the package visibility.** `--access public` is an npm-CLI flag that
   GitHub Packages does not use to set visibility, so a package can be created
   private on its first publish. An org owner sets it on the package settings
   page to match [Package visibility](#package-visibility).

`publishConfig` in `src/package.json` pins the registry
(`https://npm.pkg.github.com`) and `access: public`, so a stray `npm publish` from
a checkout cannot go to the public npm registry by mistake.

## Package visibility

The registry choice above (PR #108) is unchanged. Issue #466 added the record of
the packages' visibility on that registry.

| Package | Visibility | Decided | Reason |
| --- | --- | --- | --- |
| `@open-kitty/doc-toolkit` | **public** | 2026-12-12, by the Architect (#466), for `@spec-kitty/doc-toolkit`; carried to the new name when the Architect ratified the rename on 2026-12-16 | Any GitHub token with `read:packages` can install it, so consumers' CI, including pull requests from forks, can install it without access to this repository. |
| `@open-kitty/doc-kitty-mcp` | not decided | — | Publishable since #408; first published by the first tag after it. It is expected to follow the same rule as the toolkit, but that is the Architect's decision. Until it is recorded here and in the script, the `visibility` job does not check it. |

Public on GitHub Packages still needs a token to install: GitHub Packages never
serves npm packages anonymously. Publishing to the public npm registry as well
was an option and was not chosen.

The visibility is a setting on the package, not something the release workflow
sets. Only an org owner can change it, on the package settings page reached from
the repository's [Packages page](https://github.com/open-kitty/doc-kitty/packages).

**Last verified by an org owner:** 2026-12-12, by the Architect (#466), for
`@spec-kitty/doc-toolkit`. Not yet verified for `@open-kitty/doc-toolkit`. The
same day, the release workflow's `visibility` job read the setting back as
public on its own
([rehearsal run](https://github.com/spec-kitty/doc-kitty/actions/runs/48987572371),
dispatched on `main` at `0b0f063`).

**Install with a workflow's `GITHUB_TOKEN`, including from fork pull requests:**
expected, **still not verified**. The rehearsal above shows only that this
repository's own `GITHUB_TOKEN` can read the package's metadata; it says nothing
about a token from another repository or a fork pull request installing it. The install guides state it as expected and keep a
`read:packages` PAT secret as the fallback. To verify it, run a workflow in
another repository (ideally a consumer's, and a fork pull request there) that
installs the toolkit with only `GITHUB_TOKEN` and `packages: read`, record the
run link and date here, and drop the hedge from the README, the consumer setup
guide and the install page.

### How it is checked

- **Every release run.** The release workflow's `visibility` job reads each
  package's visibility from the GitHub REST API with the run's `GITHUB_TOKEN`
  (`packages: read`), using `.github/scripts/check-package-visibility.mjs`. It
  runs after a publish and on a rehearsal. A read that shows a different
  visibility from this table fails the job, and so does a missing token or an
  HTTP 404 (the package exists after a publish, so a 404 means it is invisible to
  the token). The run's `GITHUB_TOKEN` can read this endpoint: the 2026-12-12
  [rehearsal](https://github.com/spec-kitty/doc-kitty/actions/runs/48987572371)
  logged `@spec-kitty/doc-toolkit is public, as recorded.`, although GitHub
  documents the endpoint for classic tokens only. If the token is ever refused
  (401 or 403), the job stays green, prints a warning and adds a "NOT verified"
  line to the run summary, and the manual check below is required. If that
  starts to happen on every run, switch to an org read-only token secret. The script's
  `PACKAGES` list mirrors the table above: change both together.
- **Manual check.** Needed only when the `visibility` job warns instead of
  reading the value, or after changing the table: an org owner opens the package settings
  page, confirms the visibility matches, and updates the *Last verified* date
  above through a PR.

## Cutting a release

1. **Bump the version.** Set `version` in `src/package.json` and the same
   value in `mcp/package.json`; the workflow fails if they differ. Under `0.x`, use
   the minor number for breaking changes and the patch number for everything else.
   The version also appears in two places that CI checks against it. Update the
   `pnpm add @open-kitty/doc-toolkit@<version>` lines in
   `docs/guides/consumer-setup.md` and `example/docs/guides/install.md`. The
   generated example pages (glossary, Gherkin features) need no regeneration: a
   stamp's `by` names the version that last changed a page's content, so a
   version bump alone does not rewrite them (#398).
2. **Resync the consumption fixture.** A version bump changes the packed
   tarball, so regenerate the fixture lockfile:
   `DK_CONSUMPTION_BOOTSTRAP=1 node tests/consumption/scripts/run-consumption-test.mjs`.
   Commit the resulting `tests/consumption/consumer-fixture/pnpm-lock.yaml` change,
   which should touch only the toolkit's `integrity` and `version` lines. Also
   set the `version:` line of the `@open-kitty/doc-kitty-mcp@file:doc-kitty-mcp.tgz`
   entry in `tests/consumption/fixtures/mcp-consumer/pnpm-lock.yaml` to the new
   version (its integrity is re-pinned by the test at run time).
3. **Write the release into the CHANGELOG.** Run
   `pnpm changelog:release <version>`. It writes every fragment under
   `docs/changelog/unreleased/` into a `## [<version>] — <date>` section, moves the compare
   links and deletes the released fragments (`--date YYYY-MM-DD` overrides
   today's date). Review the diff and commit it. The workflow fails if the
   heading is missing. Between releases, each PR adds a fragment and never edits
   `[Unreleased]` (see [`docs/changelog/unreleased/README.md`](../../docs/changelog/unreleased/README.md)
   and [ADR-0072](../adr/0072-parallel-landing-without-shared-files.md)).
4. **Merge through a PR** with `ci-ok` and the consumption test green.
5. **Rehearse (optional).** Run the *Release* workflow manually from the Actions
   tab. A manual run executes every gate plus `npm publish --dry-run` and never
   publishes.
6. **Tag and push** the merged commit on `main`:

   ```sh
   git tag -a v<version> -m "v<version>"
   git push origin v<version>
   ```

   The workflow checks that the tag equals `src/package.json` `version`, re-runs
   typecheck, lint, unit tests, and the clean-room consumption test with its
   self-test (which includes the MCP server's packed-tarball test), then
   publishes the two verified tarballs to GitHub Packages with `GITHUB_TOKEN`,
   the toolkit first. A prerelease version (one with a `-`, e.g. `0.2.0-rc.1`)
   publishes under the `next` dist-tag so `latest` never moves to it.
7. **Verify** both packages on the repository's
   [Packages page](https://github.com/open-kitty/doc-kitty/packages) (or with an
   authenticated `npm view @open-kitty/doc-toolkit@<version>` and
   `npm view @open-kitty/doc-kitty-mcp@<version>` against the GitHub
   Packages registry), then create the GitHub release for the tag with the
   CHANGELOG section as its notes.
8. **Check the visibility.** Read the `visibility` job of the release run. If it
   read the value, it passed. If it warned that the visibility was not verified,
   do the [manual check](#how-it-is-checked) and record the date. This applies to
   every release, 0.8.0 included.

## When a release fails

- **Tag/version mismatch.** Delete the tag (`git push origin :v<version>`), fix
  the version on `main` through a PR, and tag again.
- **A gate fails.** Nothing was published. Fix forward through a PR and tag the
  fixed commit. Delete and recreate the tag only when no publish happened.
- **Only the toolkit published.** The toolkit publishes first; if the MCP
  server's publish then fails, that toolkit version is out and cannot be
  republished, so a re-run of the tag fails on it. Publish the verified MCP
  tarball from the run's `npm-tarball` artifact by hand
  (`npm publish ./open-kitty-doc-kitty-mcp-<version>.tgz`, with a token that has
  `write:packages`), or release the next patch for both.
- **Published by mistake.** A published version number cannot be reused. Delete
  the bad version from the repository's Packages page and release the next patch
  instead.
