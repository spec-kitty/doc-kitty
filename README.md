# DocKitty 🐱📚

![Doc Kitty: make knowledge discoverable. Bespectacled cats share an illuminated book in a tall library.](.github/assets/readme-banner.png)

**DocKitty**: a reusable [Astro](https://astro.build) +
[Starlight](https://starlight.astro.build) scaffold for **human-first,
agent-supported** documentation sites, built on the
[Common Docs](https://github.com/velvet-tiger/common-docs) documentation
convention.

Point it at a documentation tree that follows the convention and you get a
docsite plus, out of the box:

- 🗺️ `sitemap-index.xml` — standard search-engine discovery
- 📰 `rss.xml` — subscribe to documentation changes
- 🤖 `llms.txt` + a JSON **agent-API** — optimized browsing/discovery for LLM
  agents (not a RAG index; a structured, crawlable map of the docs)

**Read the documentation at
[open-kitty.github.io/doc-kitty](https://open-kitty.github.io/doc-kitty/)**:
install, adoption, authoring, architecture and decision records, published
from [`docs/`](./docs) with the toolkit itself. The worked example is at
[open-kitty.github.io/doc-kitty/example](https://open-kitty.github.io/doc-kitty/example/).

The toolchain is live: `pnpm build`, `pnpm test`, and `pnpm validate` all run,
and CI exercises build, test, frontmatter validation, and accessibility checks
on every change.

## What's in here

This repository is both the **toolkit** and its own **worked example**.

| Path            | What it is                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------- |
| [`src/`](./src)         | The **toolkit** (`@open-kitty/doc-toolkit`) — a library you install or copy into a docs repo. Exports the Starlight config preset, the metadata schema + README-as-index loader, the `rss` / `llms.txt` / agent-index route handlers, and builder scripts + tests. |
| [`docs/`](./docs)       | Documentation **about the toolkit itself**, written in the convention it describes — see [the spec](./docs/context/convention.md). Published as the toolkit's own site at `/doc-kitty/` ([ADR-0093](./docs/adr/0093-publish-the-toolkit-docs-site.md)). |
| [`site/`](./site)       | The Astro project that builds `docs/` into that site, with the toolkit. |
| [`example/`](./example) | A **worked example**: a docsite that consumes the toolkit, published at `/doc-kitty/example/`. Copy it to start your own; install with [Consumer setup](./docs/guides/consumer-setup.md). |
| [`src/skills/`](./src/skills) | Native **agent skills** (find / write / scaffold), based on Common Docs, shipped in the toolkit package and installed with `dockitty-skills`. They complement the convention doctrine in `doctrine/`. |
| [`.github/`](./.github) | CI: build + test + frontmatter validation + accessibility checks for both sites, and a Pages deploy of the toolkit docs with the example under it. |

## The convention, in one breath

Documentation is a repo-root `docs/` tree following the twelve-section **Common
Docs** convention, with two Kitty twists: **`README.md` is the section index**
(instead of `index.md`) and **carries frontmatter**, and metadata is
first-class — it drives navigation, the RSS feed, and the agent-API. See
[`docs/context/convention.md`](./docs/context/convention.md) for the full spec.

## Install the published toolkit

`@open-kitty/doc-toolkit` is published to the **GitHub Packages** npm registry
(`npm.pkg.github.com`), not the public npm registry. The package is **public**
there, but GitHub Packages never serves a package anonymously, so installing it
needs a GitHub token with the `read:packages` scope. Any such token works: you
need no access to this repository. In GitHub Actions, the workflow's own
`GITHUB_TOKEN` with `permissions: packages: read` is **expected** to be enough,
which would also cover pull requests from forks (they get no repository secrets).
That has **not been verified yet**; until it is, keep a `read:packages` PAT secret
as the fallback. See
[Package visibility](./docs/ops/releasing.md#package-visibility) for the status.
Map the `@open-kitty` scope to the registry in a
project-root `.npmrc` (no secret — commit it):

```ini
# .npmrc  (project root)
@open-kitty:registry=https://npm.pkg.github.com
```

Put the token in your **user-level** `~/.npmrc`, not the project file — pnpm does
not expand `${GITHUB_TOKEN}` in a project `.npmrc`, so a token line there is
ignored and the install fails with `401`:

```ini
# ~/.npmrc
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```sh
export GITHUB_TOKEN=ghp_your_read_packages_token
pnpm add @open-kitty/doc-toolkit astro @astrojs/starlight @astrojs/sitemap
```

The full install → configure → theme → build path is in
[Consumer setup](./docs/guides/consumer-setup.md); GitHub's own reference is
[Working with the npm registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry).
Maintainers publishing a release follow [Releasing the toolkit](./docs/ops/releasing.md).

The page frame is capped at 120rem by default. One line,
`:root { --dk-width-frame: 100%; }`, keeps it full width; see
[Cap the page width](./docs/guides/consumer-setup.md#cap-the-page-width).

## Quickstart

```sh
corepack enable
pnpm install
pnpm dev        # runs the example docsite
pnpm build      # builds example/ -> static site + sitemap + rss + agent-API
pnpm build:site # builds the toolkit's own docs (docs/ via site/) -> site/dist
pnpm preview:site # serves that build at /doc-kitty/
pnpm test       # toolkit unit tests
pnpm validate   # check docs frontmatter against the convention
pnpm build:test-dists # every dist the Playwright lane serves (drafts on, drafts off, chrome fixtures)
pnpm test:a11y        # Playwright + axe against those dists
pnpm clean      # clear ALL build caches before a from-scratch build (see note below)
```

`pnpm build` builds draft pages and marks them `noindex` (`DK_PUBLISH_DRAFTS`
is `on` unless you set it). Both live sites are deployed with
`DK_PUBLISH_DRAFTS=off`, which leaves drafts out; `example/.env.example` shows
the line and where to put it. The Playwright lane expects the drafts in every
sidebar, as in CI. `pnpm build:a11y` states `on`, so it gives that build even
when your shell sets `off`. See
[Draft publication](./docs/guides/draft-publication.md).

> [!NOTE]
> Astro's content layer persists a render cache at
> `example/node_modules/.astro/` (and Vite pre-bundles some deps under
> `example/node_modules/.vite/`) — both survive `rm -rf example/.astro
> example/dist`, since they live under `node_modules/`. If a page's rendered
> output looks stale after editing the toolkit (`src/`) while a content file
> itself didn't change, run `pnpm clean` (not just a `dist`/`.astro` wipe)
> before rebuilding. A fresh `pnpm install` (CI, a new clone) never hits this —
> only a long-lived local checkout can.

## Accreditation

DocKitty stands on the shoulders of [**Common Docs**](https://github.com/velvet-tiger/common-docs),
the documentation specification created and open-sourced by **Christopher Skene**.
The core convention — the fixed, ordered `docs/` tree, its section taxonomy, and
the metadata-first philosophy — is Christopher's original work. DocKitty adapts
and extends it (the "Kitty variation": README-as-index, first-class metadata that
drives navigation/RSS/the agent-API, and an Astro + Starlight toolkit around it).

We're grateful to Christopher for publishing Common Docs as open prior art; it
gave this project its foundation. DocKitty is an independent project and is not
affiliated with or endorsed by the Common Docs project or Christopher Skene.

- **Common Docs specification** — © Christopher Skene, licensed MIT (spec v1.2).
  See [`NOTICE`](./NOTICE).
- **DocKitty toolkit** (this repository) — © Open Kitty Community, licensed MIT.

## License

DocKitty is MIT-licensed — see [LICENSE](./LICENSE).

It builds on the Common Docs specification (© Christopher Skene, MIT). That
upstream notice is retained in [`NOTICE`](./NOTICE) as the license requires.
