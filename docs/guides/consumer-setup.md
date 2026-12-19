---
title: Consumer setup — build a docsite from the published toolkit
description: The install → configure → theme → build path for a net-new adopter, using only the published @open-kitty/doc-toolkit surface.
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Guide
kind: How-To
tags: [adoption, setup, consumer, theming, release]
authors:
  - human:stijn
related:
  - guides/adopting
  - adr/0068-github-alerts-as-starlight-asides
  - guides/draft-publication
  - guides/theme-header
  - context/convention
---

# Consumer setup — build a docsite from the published toolkit

**Audience.** An engineer standing up a net-new documentation site who has
`@open-kitty/doc-toolkit` from the **GitHub Packages** registry and wants to wire
it exactly as an external adopter would — through the package's published entry
points only, with no reach into the toolkit's own source tree. If you are
migrating an *existing* Common Docs `docs/` tree instead, start at
[Adopting the toolkit](/guides/adopting/) and return here for the configuration
and theming detail.

Every step below references either a **published toolkit entry point**
(`@open-kitty/doc-toolkit/*`) or a **file you own** in your own project
(`src/…`, `astro.config.mjs`). No step points at `@open-kitty/doc-toolkit`
package internals or a repository-internal toolkit path — that constraint is the
reuse contract (SC-005) and is machine-checked by
`tests/consumption/scripts/assert-guide-no-internal-paths.mjs`.

> **This path is proven, not aspirational.** The consumption-test fixture builds
> this exact sequence from the *packed* tarball on every CI run: install →
> configure → theme → build, with a gate asserting no toolkit source is on the
> resolution path. Where this guide shows a file, the fixture ships the worked
> equivalent.

## Quick install

The short version of this page is published on the docsite as
[Install the toolkit](https://open-kitty.github.io/doc-kitty/guides/install/).

If you just want the commands, this is the whole of
[step 1](#1-authenticate-to-github-packages) and
[step 2](#2-install-the-toolkit-and-its-peers) in one place. The toolkit lives on
the **GitHub Packages** registry, so you need a GitHub token with `read:packages`.
The package is public, so any such token works: your account needs no access to
`open-kitty/doc-kitty`. It takes **two** `.npmrc` files, because pnpm expands
`${ENV_VAR}` only in the user-level one:

```ini
# <project>/.npmrc   — maps the scope to the registry; no secret, commit it
@open-kitty:registry=https://npm.pkg.github.com
```

```ini
# ~/.npmrc           — the credential; never commit this
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```sh
export GITHUB_TOKEN=<your read:packages token>
pnpm add @open-kitty/doc-toolkit@0.8.3 astro@^7.4.0 @astrojs/starlight@^0.42.6 @astrojs/markdown-remark@^7.3.3 @astrojs/sitemap
```

Getting `401 Unauthorized` from `pnpm add`? The usual causes: the `_authToken`
line is in the project `.npmrc` instead of `~/.npmrc` (pnpm ignores it there),
or the token has no `read:packages` scope. The package is public, so a missing
grant on `open-kitty/doc-kitty` should not be the cause; if a correct token
still fails, open an issue. The sections below walk through each step and then
configure, theme, and build the site.

## Prerequisites

- Node `>=22.22.0` (the package's `engines` floor) and pnpm (`corepack enable`).
- A GitHub account with a **personal access token** that has the `read:packages`
  scope. GitHub Packages never serves npm packages anonymously, even public ones,
  so you need this to install — see [step 1](#1-authenticate-to-github-packages).
  The toolkit is public, so the token needs no access to `open-kitty/doc-kitty`.
- A project directory with a `docs/` tree that follows the
  [DocKitty](/context/convention/) (section folders, a
  `README.md` section index per folder, required frontmatter). An empty tree is
  fine — the site builds with whatever pages are present.

## 1. Authenticate to GitHub Packages

`@open-kitty/doc-toolkit` is published to the **GitHub Packages** npm registry
(`npm.pkg.github.com`), not the public npm registry, and GitHub Packages never
serves a package anonymously. Authentication has two parts that belong in two
different files: **map the scope to the registry**, and **supply a
`read:packages` token**.

Put the scope mapping in a project-root `.npmrc`. It carries no secret, so commit
it with the repo:

```ini
# .npmrc  (project root — safe to commit)
@open-kitty:registry=https://npm.pkg.github.com
```

Put the **token** in your *user-level* `~/.npmrc`, not the project file. pnpm
deliberately does **not** expand `${ENV_VAR}` in a credential read from a project
`.npmrc` — a committed file could otherwise leak the token to an
attacker-controlled registry — so a `_authToken=${GITHUB_TOKEN}` line in the
project `.npmrc` is silently ignored and the install fails with `401`. In the
user-level file the expansion works:

```ini
# ~/.npmrc  (user-level — pnpm expands env vars here)
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```sh
export GITHUB_TOKEN=ghp_your_read_packages_token
```

Equivalently, store the token directly with
`pnpm config set "//npm.pkg.github.com/:_authToken" "<token>"` (it writes to
`~/.npmrc`). See [pnpm's `.npmrc` reference](https://pnpm.io/npmrc). (Plain `npm`
*does* expand env vars in a project `.npmrc`, so the single-file form still works
there — but this toolkit installs with pnpm.)

Create the token as a
[classic PAT with `read:packages`](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-to-github-packages).
In GitHub Actions, use `actions/setup-node` with
`registry-url: https://npm.pkg.github.com` and `scope: '@open-kitty'`, pass the
workflow's built-in token as `NODE_AUTH_TOKEN`, and grant
`permissions: packages: read` — setup-node writes the credential to a
runner-level npmrc, so the env expansion works there too. GitHub's reference is
[Installing a package](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#installing-a-package).

Because the package is public, the workflow's own `GITHUB_TOKEN` is
**expected** to be enough, with no personal access token stored as a secret.
That would matter for **pull requests from forks**: GitHub gives them no
repository secrets, so a PAT secret is empty there, while their `GITHUB_TOKEN`
can still be granted `packages: read`.

> **Not verified yet.** No run has yet shown a workflow in another repository,
> or a fork pull request, installing the toolkit with only `GITHUB_TOKEN`.
> Whether it works can also depend on GitHub's cross-repository rules for
> `GITHUB_TOKEN`. Until the status in the page linked below says it is verified,
> keep a `read:packages` PAT secret as the fallback for same-repository runs,
> and expect fork pull requests that need the toolkit to fail if
> `GITHUB_TOKEN` is refused.

A job that tries the `GITHUB_TOKEN` path:

```yaml
permissions:
  contents: read
  packages: read
steps:
  - uses: actions/checkout@v5
  - uses: pnpm/action-setup@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
      cache: pnpm
      registry-url: https://npm.pkg.github.com
      scope: '@open-kitty'
  - run: pnpm install --frozen-lockfile
    env:
      NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

`pnpm/action-setup` reads the pnpm version from your `packageManager` field.
The visibility decision, the date an org owner last verified it, and whether the
`GITHUB_TOKEN` path is verified are recorded in
[Releasing, Package visibility](https://github.com/open-kitty/doc-kitty/blob/main/docs/ops/releasing.md#package-visibility)
(#466).

## 2. Install the toolkit and its peers

The toolkit declares three peers, so install them alongside it: `astro`
(`>=7.2.10 <8`), `@astrojs/starlight` (`>=0.42.0 <0.43.0`) and
`@astrojs/markdown-remark` (`>=7.3.0 <8`).
`@astrojs/sitemap` comes with the toolkit as a regular dependency, so you do not
need to add it (the on-site install guide leaves it out); the command below keeps
it explicit, as the consumption-test fixture does. Pin the version you want to
track:

```sh
pnpm add @open-kitty/doc-toolkit@0.8.3 astro@^7.4.0 @astrojs/starlight@^0.42.6 @astrojs/markdown-remark@^7.3.3 @astrojs/sitemap
```

Pin a real release (as above, 0.4.0) rather than a floating range so your build
is reproducible against a known published surface. Upgrading from 0.3? Follow the
[0.3 to 0.4 migration guide](../migrations/0.3-to-0.4.md) first.

## 3. `astro.config.mjs` — wire the integrations

Compose the toolkit's Astro integrations through the published `/config` entry
point. `defineDocKittyIntegrations` returns the integration array Starlight and
the feed/agent-API generators need:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { defineDocKittyIntegrations } from '@open-kitty/doc-toolkit/config';
import { myTheme } from './src/theme/index.ts'; // your consumer theme — see step 6

const SITE = 'https://you.example.com';
const BASE = '/docs'; // '' or '/' if you deploy at the domain root

export default defineConfig({
  site: SITE,
  base: BASE,
  integrations: defineDocKittyIntegrations({
    title: 'My Docs',
    description: 'What this documentation set is.',
    // MUST equal the site `base` above — the sitemap draft filter strips this
    // prefix to compare routes. The loader in step 4 must use the same value.
    base: BASE,
    theme: myTheme,
    markua: true,
    indexBasename: ['README', 'index'],
    // Pages print clean and light (ADR-0081). New sites start with it on; leave it
    // out to keep a site printing as it did before.
    print: true,
  }),
});
```

Two invariants to hold from the start:

- **`base` appears twice and must match** — once as Astro's `site`-level `base`,
  once inside `defineDocKittyIntegrations`. A based deployment (GitHub Pages, a
  sub-path) exercises the toolkit's base-prefix seam; a mismatch drifts the
  sitemap filter and feed URLs.
- **`indexBasename` is set here, once.** The docs loader in step 4, the scripts and
  the link check all read this value. Do not repeat it anywhere else
  ([ADR-0050](../adr/0050-route-collisions-and-single-index-setting.md)).
- **Astro `redirects` targets need the base, but only once.** Astro does not
  add `base` to a redirect target, so a based site writes it in front:
  `'/old/': '/docs/new/'`. If you build the targets from a variable, as in
  `` `${BASE}${to}` ``, a site at the domain root must not use `'/'` there: that
  gives `//new/`, which a browser reads as a link to the host `new`. Use `''` for
  `BASE` at the root, or strip its trailing slash before you join.

The generated glossary pages follow this setting. They are named `index.md` when
your list contains `index`, and otherwise take your first index name (`README.md`
for the default). You do not need to add `index` to the list for the glossary to
work. A `README`-only site gets its glossary hub as `glossary/README.md`, served at
`/glossary/`. The hub sits in the sidebar and lists its contexts like any other
section index.

**The sidebar is generated for you.** With no `sidebar` option, the toolkit
builds one from your section registry and your pages: nested folders are
labelled by their index page's title and ordered by its `sidebar.order`, and
each section's index comes first
([how pages appear in the sidebar](./authoring.md#how-your-pages-appear-in-the-sidebar)).
If you pass your own `sidebar` here, or through the `starlight` option, it is
rendered exactly as you wrote it. A `starlight.routeMiddleware` of your own runs
after the toolkit's, on the route data the toolkit has already shaped.

### Leave folders out of the site

A docs tree often holds folders you keep in git but do not publish: an archive,
internal reports, working notes. List them once, in `exclude`, relative to your
docs folder:

```js
defineDocKittyIntegrations({
  title: 'My Docs',
  exclude: ['archive', 'reports', 'plans/engineering-notes'],
});
```

Nothing under a listed folder is part of the site. It gets no page, no sidebar
entry, no search record, and no line in the sitemap, `rss.xml`, `llms.txt` or the
agent API. The loader does not read the files, so their frontmatter is not
checked, and `dockitty-validate-frontmatter` and `dockitty-check-links --strict`
skip them too. You do not edit the files, and you do not mark them as drafts.

- **Folders, not patterns.** Each entry is a folder path relative to `docsDir`,
  with no glob syntax. `archive` leaves out `archive/` and everything under it,
  but not `archived/`. To leave out several folders, list each one.
- **Each folder must exist, with the same letter case.** A typo would otherwise
  publish the folder, so the config fails with `[dk-config] exclude: "…" is not a
  folder under docs`.
- **A link into an excluded folder is a broken link.** `dockitty-check-links
  --strict` reports it as `link target is excluded from the site (the folder
  "archive" is in exclude …)`, and a `related:` ref into one fails the build with
  the same words. `dockitty-assert-no-broken-links` reports a link to an
  excluded page as `target is excluded from the site` when you pass `--docs
  <your docs folder>`; without `--docs` it still fails the link, as `no matching
  page or file in dist`. A *relative* `.md` link into an excluded folder is not
  rewritten by the build, so that gate always gives the generic reason for it;
  run `dockitty-check-links --strict` to have it named as excluded.
- `_meta/` stays reserved, as before; you do not list it.

The gates read `exclude` from `astro.config.mjs`, like the index names, and print
the list:

```text
excluded folders: archive, reports, plans/engineering-notes (from astro.config.mjs)
```

[ADR-0070](../adr/0070-excluded-folders.md) explains the design.

## 4. `src/content.config.ts` — register the collections

Register the `docs` collection Starlight expects, plus the two citation-catalog
data collections, from the published `/schema` entry point. Keep the loader
`base` equal to the integration `base` from step 3:

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import {
  docKittyDocsSchema,
  docKittyDocsLoader,
  docKittyBibliographySchema,
  docKittyBibliographyLoader,
  docKittyToolsSchema,
  docKittyToolsLoader,
} from '@open-kitty/doc-toolkit/schema';

export const collections = {
  docs: defineCollection({
    // `base` MUST match astro.config.mjs. Leave `indexBasename` out: the loader
    // reads it from defineDocKittyIntegrations, and a different value stops the build.
    loader: docKittyDocsLoader({ base: 'docs' }),
    schema: docKittyDocsSchema(),
  }),
  bibliography: defineCollection({
    loader: docKittyBibliographyLoader(),
    schema: docKittyBibliographySchema(),
  }),
  tools: defineCollection({
    loader: docKittyToolsLoader(),
    schema: docKittyToolsSchema(),
  }),
};
```

The loader `base: 'docs'` is the *content root* (where your `docs/` tree lives),
which is independent of the *URL* `base` (`/docs`) from step 3 — the former tells
the loader where to read files, the latter tells Astro where the site is served.

**Use `docKittyDocsLoader` for the `docs` collection.** It is where draft pages
are left out of a build that sets `DK_PUBLISH_DRAFTS=off` (step 7). A site that
loads `docs` another way builds its drafts with that setting too, and gets a
warning at the end of the build.

## 5. `src/pages/*` — add the route endpoints

The feeds and agent-API are Astro route endpoints you own, each delegating to a
published `/routes` factory. Add these files under `src/pages/`:

```ts
// src/pages/rss.xml.ts
import { rssRoute } from '@open-kitty/doc-toolkit/routes';
export const GET = rssRoute({ title: 'My Docs', description: 'Documentation updates.' });
```

```ts
// src/pages/llms.txt.ts
import { llmsTxtRoute } from '@open-kitty/doc-toolkit/routes';
export const GET = llmsTxtRoute({ title: 'My Docs', description: 'What this documentation set is.' });
```

```ts
// src/pages/api/index.json.ts
import { agentIndexRoute } from '@open-kitty/doc-toolkit/routes';
export const GET = agentIndexRoute({ title: 'My Docs' });
```

The index and each page record carry `_links` to the surfaces below. The toolkit
detects which of them your site mounts, from its routes at their standard paths,
and links only those: `llms.txt`, the sitemap (which also needs `site` set), the
feed, the bibliography, the scenarios index and the per-page record. A surface you
do not mount is not linked, so there is nothing to turn off. `links` is the
override, for a route you mount at a non-standard path that detection cannot see:

```ts
export const GET = agentIndexRoute({
  title: 'My Docs',
  links: { rss: true }, // rss.xml is mounted at a custom path
});
```

`links` takes `pages`, `rss`, `bibliography` and `scenarios`, and the opt-in
`mcp`, which is off unless you set it. `llms` and `sitemap` follow detection
alone. The MCP server is not published yet, so `mcp: true` points readers at
the build-from-source steps rather than at a package; see
[Let your own site advertise the wiring](./mcp-server-quickstart.md#let-your-own-site-advertise-the-wiring).

On the page route, `agentPageRoute({ links: { index: false } })` drops the `up`
link when you do not mount the index route. A site that mounts the index but not
the per-page route needs no option: the index leaves out the per-page `self` link. If you mount the index somewhere
other than `/api/index.json`, pass the same `indexPath` to both routes. The index
uses it for its own `self` link and each page uses it for `up`:

```ts
export const GET = agentIndexRoute({ title: 'My Docs', indexPath: '/v2/api/index.json' });
// and in the page route:
const route = agentPageRoute({ indexPath: '/v2/api/index.json' });
```

Tell `pnpm assert:artifacts` where the build puts the index with `--index-path`.
The value is relative to `dist` (without the site base), so the route above
needs:

```sh
pnpm assert:artifacts --index-path v2/api/index.json
```

The check then reads that file, takes your base from its `self` link and follows
its `_links` to other JSON files. Usage or config errors exit 2, and check
failures exit 1. One leading `/` is ignored; a value containing `..`, an empty
value, or a drive or `//` path exits 2. A `--index-path` that names no built
file fails the check (exit 1).

`pnpm assert:artifacts` then checks the links. It reads every `_links` href in
`dist/api/**/*.json`, removes your site origin and base, and looks for the file
in the build. A link to `/guides/setup/` must have `guides/setup/index.html`. A
link that points nowhere fails the build:

```text
assert:artifacts: FAIL — agent _links: api/index.json links to https://docs.example/docs/rss.xml, but rss.xml was not built
```

Detection leaves out the link for a surface you do not mount, so this fails only
when a `links` override forces a link on for a route that is not there. Remove
the override or fix the path (see above). The check reads your base from the index's own `self` link, which must
end in the path of the file it reads (`api/index.json`, or your `--index-path`).
If it does not, the check fails and says it cannot derive the base. [ADR-0058](../adr/0058-build-state-owner-and-config-split.md#5-the-agent-api-gains-_links)
lists every relation.

```ts
// src/pages/api/bibliography.json.ts
import { bibliographyRoute } from '@open-kitty/doc-toolkit/routes';
export const GET = bibliographyRoute();
```

If you turn on generated Gherkin feature pages (the `gherkin` option with
`sources`), there is no route file to add: the integration serves
`/api/scenarios.json` itself, using the `sourceRoot` and `sourceUrlPrefix` you gave
`gherkin`. A site that already has `src/pages/api/scenarios.json.ts` can keep it;
the integration then leaves it alone. If you later remove the `gherkin` option but
keep the generated pages, mount `scenarioIndexRoute()` there yourself.

If you publish reveal.js slide decks (`kind: Presentation` pages under
`presentations/`), add the out-of-frame deck route. It wires the deck layout and
slug helper from their published entry points:

```astro
---
// src/pages/presentations/[...slug].astro
import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import DeckLayout from '@open-kitty/doc-toolkit/layouts/DeckLayout.astro';
import { deckRouteParams } from '@open-kitty/doc-toolkit/deck/deck-slug';

export const prerender = true;

export async function getStaticPaths() {
  const decks = (await getCollection('docs')).filter(
    (entry) => entry.data.kind === 'Presentation' && entry.id.startsWith('presentations/'),
  );
  return decks.map((entry) => ({ params: deckRouteParams(entry), props: { entry } }));
}

interface Props { entry: CollectionEntry<'docs'>; }
const { entry } = Astro.props as Props;
---

<DeckLayout entry={entry} />
```

The route yields nothing until you author a deck, so wiring it early costs
nothing and proves the deck exports resolve.

## 6. A consumer theme — refine `--dk-*`, never `--sl-*`

A consumer theme is a **declarative data record**: it `extends` a brand (or the
shipped default) and shallow-overrides a subset of `--dk-*` tokens the toolkit
folds over the brand, then over the default. There are exactly two placements,
and which one a value takes is decided by whether it varies between light and
dark mode.

**Mode-invariant values** (a font family, a radius, a tracking value that is the
same in both modes) go in the object `tokens` map. The object form is
mandatory here: a string css-path token form would be imported at the *top* of
the generated sheet and then overridden by the later generated `:root`,
inverting consumer precedence.

```ts
// src/theme/index.ts
import { specKittyTheme } from '@open-kitty/doc-toolkit/themes/spec-kitty/index.ts';
import type { DocKittyOptions } from '@open-kitty/doc-toolkit/config';

// `DocKittyTheme` is named via the one published surface that carries it — the
// `theme` option of `defineDocKittyIntegrations` — so the theme stays on the
// package's public exports only.
type DocKittyTheme = NonNullable<DocKittyOptions['theme']>;

export const myTheme: DocKittyTheme = {
  name: 'press',
  extends: specKittyTheme, // or omit `extends` to layer straight over the default
  tokens: {
    '--dk-font-display':
      '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, ui-serif, serif',
    '--dk-radius-md': '0.125rem',
    '--dk-tracking-caps': '0.2em',
  },
  customCss: ['./src/theme/press.css'],
};

export default myTheme;
```

**Mode-varying colour** (surfaces, heading ink, and any accent group the brand
restates per mode) cannot live in the object map — one value per key would
re-emit the light value in dark. It ships in a `customCss` sheet you own, under
**both** `:root` and `:root[data-theme='dark']`:

```css
/* src/theme/press.css */
:root {
  --dk-color-surface-1: #faf7f0;
  --dk-color-text-strong: #1a1410;
  --dk-color-accent: #a6231f;
  --dk-color-accent-text: #ffffff;
}
:root[data-theme='dark'] {
  --dk-color-surface-1: #232019;
  --dk-color-text-strong: #f4efe6;
  --dk-color-accent: #a6231f;
  --dk-color-accent-text: #ffffff;
}
```

Both blocks are mandatory: the toolkit layers your sheet after its generated
token sheet, so a bare `:root` override wins in light by source order — but the
generated sheet re-declares every mode-varying key under its own
`:root[data-theme='dark']` block (specificity `0,2,0`), which out-ranks a bare
`:root` in dark regardless of load order. Matching that selector is what makes
your value win in both modes.

**Never set a `--sl-*` key.** A theme addresses `--dk-*` tokens only; the
`--dk-*` → `--sl-*` bridge is toolkit-owned, and the theme merge rejects a
`--sl-*` key. A distinct set of at least five `--dk-*` overrides is what proves
the consumer layer actually won the cascade in the built output.

### Cap the page width

The page frame holds the sidebar, the reading pane and the "On this page" rail.
The reading pane is the area between sidebar and rail. The reading column is the
text block centred in it, at most 960px (60rem, see
[ADR-0053](../adr/0053-reading-width.md)).

Since 0.4.0 the frame is capped at 120rem by default
([ADR-0064](../adr/0064-default-frame-cap.md)). On a viewport wider than 1920px
the frame is 1920px wide and centred. At 1920px and narrower the frame is the
full viewport, so those layouts are unchanged.

To keep the frame full width at every viewport, set one token on `:root` in the
same sheet:

```css
/* src/theme/press.css */
:root {
  --dk-width-frame: 100%;
}
```

To set another cap, give the token any length or percentage, such as `100rem`.
A much narrower cap, such as `90rem`, leaves little space beside the column on
very wide screens: 24px on each side at 2560px on a rail page.

| | |
|---|---|
| Token | `--dk-width-frame` |
| What it does | sets the width of the page frame |
| Default | `120rem` (1920px at the default root font size) |
| Accepts | a length (`100rem`, `1440px`) or a percentage (`100%`, `80%`) |
| Applies from | a 50rem (800px) viewport; below it the frame is never capped |
| Invalid value | behaves as `1920px`, the registered initial value |

What follows a cap that is narrower than the viewport:

- the frame is exactly that wide and centred;
- the sidebar starts at the frame's start edge, not the viewport's;
- the header bar still spans the viewport, and its content is padded so it lines
  up with the frame's edges;
- the rail ends at the frame's end edge, and its collapse toggle stays on the
  rail's edge;
- on a right-to-left page all of this is mirrored.

With the default on a 2560px viewport the frame is 1920px wide, from 320px to
2240px. On a rail page the column then has 192px of space on each side; with a
full-width frame it has 512px.

Five things to know:

- **Set it on `:root`.** The gutter beside a capped frame is computed on
  `:root`, and the sidebar, the header content and the toggle are moved in by
  it. A token set on an inner element caps the frame and leaves those three at
  the viewport edge.
- **An invalid value is harmless.** The token is a registered property, so
  `--dk-width-frame: banana` behaves as its registered initial value, `1920px`.
  That equals the 120rem default at the default 16px root font size. A browser
  without `@property` support gives a full-width frame instead.
- **Outside the frame the chrome bleeds out.** On a viewport wider than the
  cap, the header bar and its bottom border still span the full viewport, and
  the sidebar panel's tint runs out to the viewport's start edge, while its
  navigation stays on the frame ([ADR-0066](../adr/0066-sidebar-tint-bleeds-past-the-frame.md)).
  The space after the frame's end edge is the page background.
- **The rail keeps one width.** From a 72rem (1152px) viewport the rail is as
  wide as the sidebar (18rem, 288px). The reading pane takes the rest of the
  frame, and the column is the pane less 24px of padding on each side, up to
  960px. On a rail page the column is 528px at a 1152px viewport, 656px at
  1280px, 816px at 1440px, and 960px from 1584px.
- **The header search starts where the column starts.** On pages with and
  without a rail, with the rail expanded or collapsed, the search box lines up
  with the column's start edge. A site title wider than the space before the
  column keeps the search after the title, as stock Starlight does.
- **The column moves between rail and no-rail pages.** A page without a rail
  centres the column in a wider pane, so it starts further along: 144px further
  from a 1600px viewport. This is intended (#204); see
  [Collapsible TOC rail](../architecture/collapsible-toc-rail.md#rail-and-no-rail-pages-the-column-shift-is-accepted).

The token is described in [ADR-0045](../adr/0045-frame-width-token.md), and the
120rem default in [ADR-0064](../adr/0064-default-frame-cap.md).

### Replace the site header

A theme can supply its own header component through the `dk:site-header` slot.
The toolkit renders it in place of the stock header; a theme that sets no such
slot keeps the stock header unchanged. A replacement must put back the parts it
still wants (site title, search, theme select). See
[Theme header](./theme-header.md).

### Starlight plugins that override the sidebar

The toolkit renders Starlight's sidebar through its own `Sidebar` carrier, which
adds the script that scrolls the current entry into view before first paint
([ADR-0063](../adr/0063-sidebar-carrier.md)). A `Sidebar` override passed
through `starlight.components` is discarded. A Starlight plugin in
`starlight.plugins` that overrides `Sidebar` does win, because plugins run after
the user config, and the reveal is then lost. If you use such a plugin, have its
sidebar render `@open-kitty/doc-toolkit/components/Sidebar.astro` to keep it:

```astro
---
import ToolkitSidebar from '@open-kitty/doc-toolkit/components/Sidebar.astro';
---
<ToolkitSidebar {...Astro.props} />
```

The reveal needs JavaScript. Without it the sidebar stays scrolled to the top.

## 7. Build

```sh
astro build
```

`dist/` then contains the rendered site plus `sitemap*.xml`, `rss.xml`,
`llms.txt`, and the `api/*.json` agent-API. Deploy `dist/` to any static host;
a based deployment (a sub-path) is covered by the `base` you set in step 3.

**Set `DK_PUBLISH_DRAFTS=off` in the build that deploys your live site.** A
page with `doc_status: draft` (or no `doc_status`) is a draft. By default a
build writes the page, lists it in the sidebar, marks it `noindex` and leaves it
out of site search. With `DK_PUBLISH_DRAFTS=off` the page is not built and not
listed. The sitemap, `rss.xml`, `llms.txt` and `api/index.json` never list a
draft, with either value. Set the value in the deploy job's environment, or
commit a `.env.production` file containing `DK_PUBLISH_DRAFTS=off`, which
`astro build` reads and `astro dev` does not. If your Vite config sets `envDir`,
put the file there; if you build with `--mode <name>`, name it `.env.<name>`. The
gates take `--mode` and `--env-dir` for the same cases. The values, the env-file
order and a deployment check are in [Draft publication](./draft-publication.md).

### Run the gates on your tree

The toolkit ships its bare-Node gates as package binaries, so run them through
your package manager rather than by a path into `node_modules`:

```sh
pnpm exec dockitty-validate-frontmatter docs
pnpm exec dockitty-check-links docs --strict
astro build && pnpm exec dockitty-assert-no-broken-links dist --base /docs --site https://you.example.com --docs docs
```

`--docs docs` lets the built-link gate read the folders you
[exclude](#leave-folders-out-of-the-site), so a link into one is named as such.
Leave it out if you exclude nothing.

The gates read your index names from the `indexBasename` in `astro.config.mjs`, so
they agree with the build. `dockitty-check-links`, `dockitty-assert-build-artifacts`
and `dockitty-check-redirect-coverage` also evaluate `astro.config.*` to find your
`envDir`: a config that will not evaluate stops them with exit 2, and
`--env-dir <dir|false>` skips the evaluation. `dockitty-check-links` prints where it got them, once per
root:

```text
index names: README,index (from astro.config.mjs)
```

With no site config next to the root, the check warns on stderr
(`no astro.config.* found for <root>; assuming index names README`) and uses
`README`, the build's default. If your config lives elsewhere, for example because
`docs` sits two folders below the site, pass `--astro-config <path>`. With several
roots the option applies to every strict root. A path that does not exist, or a
config that cannot be loaded, makes the command exit with status 2. Reading the
config takes about one second per run. The same holds for
`dockitty-validate-frontmatter`, `dockitty-check-redirect-coverage`,
`dockitty-generate-feature-pages`, `dockitty-new-doc` and `dockitty-scaffold`, which
all print the same `index names:` line and accept `--astro-config`.

To leave a folder of files that are not pages out of `dockitty-check-links` and
`dockitty-validate-frontmatter`, pass `--exclude <folder>`, once per folder. Use
it for a tree with no site config, such as changelog fragments under your own
`docs/`; a built site leaves folders out with its `exclude` option instead. The
path is relative to the working directory and must be an existing folder inside
one of the roots, or the command exits with status 2.

`DK_INDEX_BASENAME` is internal: `defineDocKittyIntegrations` sets it, and you must
not set it by hand. See [Internal environment names](#internal-environment-names).

The other binaries are `dockitty-check-redirect-coverage`,
`dockitty-validate-catalog`, `dockitty-new-doc`, `dockitty-scaffold`,
`dockitty-generate-legacy-redirects` (see
[Keeping .html URLs](../migrations/legacy-html-urls.md)), and
`dockitty-generate-feature-pages` (see
[Gherkin feature pages](#optional-gherkin-feature-pages) below). The same files are
also importable as `@open-kitty/doc-toolkit/scripts/<name>.mjs`.

### Keep the ADR index honest

If your docs hold ADRs with an index table in `docs/adr/README.md`,
`dockitty-adr-index` writes that table from the ADR files and checks it in CI:

```sh
pnpm exec dockitty-adr-index                 # rewrite the table in docs/adr/README.md
pnpm exec dockitty-adr-index --check         # exit 1 when the table is stale
pnpm exec dockitty-adr-index --check-ids     # exit 1 when two ADRs share an id
```

`--check-ids` names both files of every shared id, for example
`0072: 0072-a.md, era/0072-b.md`. It reads ids by your charter's
[`adr.id`](#8-govern-your-docs--the-documentation-charter) rule, so it covers
numbered and date-named ADRs, era folders included. `--dir` names the ADR folder
(default `docs/adr`), `--readme` the index file (default `<dir>/README.md`),
`--docs-root` the folder whose `_meta/charter.yaml` gives the id rule (default
the parent of `--dir`), and `--docs` your site's docs folder, so ADRs in an
[excluded folder](#leave-folders-out-of-the-site) stay out of the table. The
command replaces only the table and keeps the prose above and below it.

Like the other gates, it exits 0 on success, 1 when a check fails, and 2 on a
usage error: an unknown option, a missing value, `--check` with `--check-ids`,
a folder or README that does not exist, a README with no table, or a malformed
`adr.id`. A CI step:

```yaml
- name: ADR index
  run: |
    pnpm exec dockitty-adr-index --dir docs/adr --check
    pnpm exec dockitty-adr-index --dir docs/adr --check-ids
```

Before 0.8.0 there was no bin, and some sites called the script by its path in
the installed package. That path keeps working, but the bin is the published
interface: switch to it.

**Links between pages.** You can write either form. A root-absolute route such as
`/guides/setup/` works as it did. A relative link to another page's Markdown file,
such as `[setup](../guides/setup.md)` or `[setup](./setup.md#install)`, is now
rewritten to that page's route at build, with your `base` applied, and it also
works when a reader opens the file on GitHub. The link is resolved from the folder
of the file that holds it. Only `.md` and `.mdx` targets are rewritten. A link the
build cannot resolve is left as you wrote it, and `dockitty-assert-no-broken-links`
reports it after the build. That covers a target that is not a page (such as a log
file), a draft that is not published, and a path that leaves the docs tree. Raw
HTML anchors are not rewritten. After you rename a page, restart the dev server.

**What `dockitty-check-links` checks.** It reads a root one of two ways.

- **Without `--strict`, a root is read as files**, the way GitHub shows a
  repository's own `docs/` folder. A relative link, a reference-style definition
  (`[label]: target`) or a `related:` ref passes when the file or folder it names
  exists. A missing target is dangling. Nothing else is reported, and draft status
  is not consulted.
- **With `--strict`, a root is read as a built site.** A relative `.md` or `.mdx`
  link passes only when the build would turn it into a route. It uses the same
  function as the build, so it needs your site's index names. It also reports:
  - a link to a file that is not a published page, such as a log file;
  - a path that goes up out of the docs folder and comes back in;
  - a link to an existing file outside the docs tree;
  - a link with a malformed `%` escape;
  - a link to a folder that has no index page;
  - a bare relative link with no extension;
  - a link to a draft page, when drafts are not published (set
    `DK_PUBLISH_DRAFTS=off` for that check).

  A folder link is answered from the route table. A `related:` ref is matched
  against page ids, as the build does. A root-absolute link is checked only for a
  draft target; whether its route exists is left to the built-link gate. Lookup is
  case-sensitive, as in the build.

Pass `--strict` for a site you build with the toolkit, as in the command above.
`example/docs` in the toolkit's own repository is always strict. If an Astro config
file sits next to a root that is not strict, the command prints one note that the
folder looks like a built site and that `--strict` makes the check agree with the
built-link gate. The note does not change the exit code.

`--index-basename` is optional. If you pass it, it must list the same names as your
`astro.config.mjs` (order and letter case are ignored, and the config's order wins),
or the command exits with status 2. A name that is not a plain file name, the
`--name=value` form and an unknown option also exit with status 2. `--help` lists
the options.

**Two files on one address stop the build.** If `guide/README.md` and
`guide/index.md` both exist, or `page.md` beside `page.mdx`, or two pages whose
addresses differ only by letter case, the build, `dockitty-check-links --strict` and
`dockitty-validate-frontmatter` stop and name every file and the address. Drafts
count. The message looks like this:

```text
[dk-routes] 1 route collision(s) in docs: two or more files would be served at the same address.

  /guide/
    docs/guide/README.md
    docs/guide/index.md

Each address can hold one page. Rename or remove all but one file in each group
(for example rename docs/guide/index.md to docs/guide/overview.md), or merge their content.
```

Rename or remove all but one file in each group. Markdown under a `_meta/` folder,
or named `_meta.md`, is not a page: it is not published, linked or checked.

## 8. Govern your docs — the documentation charter

Everything above renders and validates a *default* docsite. To change what
governs your tree — the vocabulary, the sections, the status set, the required
fields — author a single optional file, `docs/_meta/charter.yaml`. It is the one
authoritative surface; an absent or empty charter resolves to the shipped
defaults with no error, and it needs no Spec Kitty runtime to resolve
([ADR-0042](/adr/0042-native-documentation-charter/)). Each axis is independent —
declare only the ones you want to change.

```yaml
# docs/_meta/charter.yaml
version: 1
vocabulary:
  types:
    aliases:   { Feature: Capability }
    forbidden: [ Feature ]
statuses:
  add: [ deprecated ]
required_fields:
  optional: [ updated ]
sections:
  entries:
    - { id: context,      label: Context,          order: 10, type: Context }
    - { id: architecture, label: Architecture,     order: 20, type: Architecture }
    - { id: adr,          label: Decision Records, order: 30, type: ADR }
    - { id: guides,       label: Guides,           order: 40, type: Guide }
```

The governable dimensions:

- **Vocabulary — `type` / `kind`** (*overridable*). Alias, forbid, or pass
  through terms over the canonical sets. A forbidden authored `type` hard-fails
  the gate; an unknown-but-not-forbidden value warns.

  ```yaml
  vocabulary:
    types: { forbidden: [ Feature ], aliases: { Feature: Capability } }
    kinds: { aliases: {}, forbidden: [] }
  ```

- **Sections / information architecture — `sections`** (*overridable*). The section
  registry lives under `sections.entries` — a list of records with the same shape as
  the legacy `_meta/sections.yaml` entries (`id`, `label`, an integer `order`, `type`,
  optional `feeds`, `purpose`, and sub-path `subtypes`). Order is the per-entry
  integer `order` (ascending), not a list of ids. The section-index basename is
  configured in `astro.config.mjs` (`indexBasename`), not in the charter.

  ```yaml
  sections:
    entries:
      - { id: context, label: Context, order: 10, type: Context, purpose: "Why we exist", feeds: [rss] }
      - { id: guides,  label: Guides,  order: 20, type: Guide }
  ```

- **Statuses — `statuses.add`** (*overridable, extend-only*). You may **add**
  values to `doc_status`; the canonical set (`draft`, `active`, `deprecated`,
  `superseded`, `durable`) is reserved. Removing or aliasing-away a canonical
  status fails closed. An unknown-and-not-added status on a page warns.

  ```yaml
  statuses:
    add: [ archived ]
  ```

- **Required-field floor — `required_fields.optional`** (*overridable, with a
  floor*). Relax listed required fields for your consumer — **except `title`**,
  which is always required. Listing `title` fails closed with a floor message.

  ```yaml
  required_fields:
    optional: [ updated ]
  ```

  The canonical required set is `title`, `description`, `doc_status`, `updated`
  and `kind`. A corpus that does not carry `kind` on every page yet can list
  `kind` here until it does ([ADR-0065](/adr/0065-kind-required-again/)).

- **Fields required by status — `required_fields.when_status`**
  (*overridable*). Make a field required when a page has a given `doc_status`.
  Use this when your process gives a status a meaning. For example, "`active`
  means approved, and approval is recorded in `verified`":

  ```yaml
  required_fields:
    when_status:
      active: [ verified ]
  ```

  With this charter, an `active` page without a `verified` entry fails both
  `dockitty-validate-frontmatter` and the build. The error names the page, the
  field and the status. A field is missing when it is absent, `null`, a whitespace-only string, an
  empty list (`verified: []`) or an empty mapping (`{}`). The rule
  checks only that the field is present, not what it says, so a check that
  `verified[].by` is a human actor is still a review task. A page with no
  `doc_status` is read as `draft`. Generated pages (glossary, Gherkin) are
  exempt. A status must be canonical or listed under `statuses.add`, and a field
  must be one the frontmatter schema declares. Anything else fails at charter
  load, naming the key. Without `when_status`, nothing changes
  ([ADR-0088](/adr/0088-required-fields-when-status/)).

- **ADR id — `adr.id`** (*overridable*). How an ADR's id is read from its file
  name, for the generated ADR index and the ADR cards of a `kind: Hub` page. By
  default it is the `NNNN-` prefix (`0032-slug.md` → `0032`). A corpus of
  date-named ADRs uses the `date-seq` preset: `2026-03-09-1-slug.md` →
  `2026-03-09-1`, ordered by date, then by the sequence number (`-2` before
  `-10`). For any other scheme, give a `pattern` with a named `id` group; optional
  `date` and `seq` groups set the order. The pattern is matched against the
  lowercased file name, and case does not matter: `'^(?<id>ADR-\d+)-'` and
  `'^(?<id>adr-\d+)-'` both read `ADR-12-Use-X.md`. The id always shows
  lowercased (`adr-12`) on hub cards and in the generated index, so it agrees
  with the page's URL. Escapes such as `\D` and `\W`, group names and
  back-references keep their meaning.

  ```yaml
  adr:
    id:
      preset: date-seq      # or: pattern: '^(?<id>adr-\d+)-'
  ```

  When an ADR has no body `## Status` section, its frontmatter `status` is shown,
  and when it has no `updated`, its frontmatter `date`. The generator
  (`dockitty-adr-index`) reads the charter next to its `--dir` (`docs/adr` → `docs/_meta/charter.yaml`); pass
  `--docs-root` when it lives elsewhere. See
  [ADR-0069](/adr/0069-configurable-adr-id-and-frontmatter-status/).

A malformed charter fails the build naming the file and offending key; an unknown
*top-level* key only warns. If you already run a legacy `_meta/vocabulary.yaml`
or `_meta/sections.yaml`, both keep working (you will see one deprecation notice)
— consolidate them with [Migrating to the charter](/guides/migrating-to-charter/).

## Measures catalog

A page can list the technical and organisational measures it evidences in its
`tom_classification` field
([ADR-0080](/adr/0080-tom-classification-field-and-measures-catalog/)). The ids
resolve against a measures catalog. You need no configuration for it.

> [!CAUTION]
> This is not legal advice. The default labels name headings from public
> legislation. A classified page marks evidence for a measure; it does not make a
> description of your measures specific or sufficient.

**The default.** When `docs/_meta/measures.yaml` is absent, the toolkit uses its
shipped default: the 17 example headings of Decision (EU) 2021/914, Annex II.
Headings 1 to 4 also carry GDPR Article 32(1)(a) to (d). Each record links the
nearest W3C DPV concept, which is a pointer for linked-data tools, not a legal
equivalence. A tree that never uses `tom_classification` is unaffected.

**Your own catalog.** Write `docs/_meta/measures.yaml` as a YAML list of records:

```yaml
# docs/_meta/measures.yaml
- id: a-5-15-access-control
  label: Access control
  nature: organisational
  frameworks:
    - { framework: iso-27001-2022-annex-a, ref: "5.15" }
- id: transmission-protection
  label: Protection of data during transmission
  nature: technical
  frameworks:
    - { framework: eu-scc-2021-914-annex-ii, ref: "6" }
  dpv: https://w3id.org/dpv#EncryptionInTransfer
```

| Field | Required | Value |
|---|---|---|
| `id` | yes | kebab case, unique in the file |
| `label` | yes | non-empty string |
| `nature` | yes | `technical`, `organisational`, `legal` or `physical` |
| `frameworks` | yes | non-empty list of `{ framework, ref }` |
| `dpv` | no | an `http(s)` concept IRI |

Your file **replaces** the default wholesale. There is no merge. To keep some
default measures, write their records into your file in the shape above. The
`transmission-protection` record in the example is the default one, written out.
The defaults are listed in `lib/measures-default.mjs` of the installed
`@open-kitty/doc-toolkit` package, one row per heading:
`[id, label, nature, DPV term, GDPR reference]`. Turn a row into a record like
this:

- `id`, `label` and `nature` copy across as they are.
- `frameworks` gets `{ framework: eu-scc-2021-914-annex-ii, ref: "<n>" }`, where
  `<n>` is the row's position, from 1 to 17. Rows 1 to 4 also get
  `{ framework: eu-gdpr, ref: "<GDPR reference>" }`.
- `dpv` is `https://w3id.org/dpv#` followed by the DPV term.

Ids from a paywalled standard, such as ISO/IEC 27001 Annex A or BSI C5, are
yours to add under your own licence terms.

A malformed catalog fails the build and `pnpm validate:catalog`, naming the file
and the record. This holds even when no page uses the catalog yet: a duplicate id,
a missing field or an unknown `nature` is reported. An unknown measure id on a
page fails both as well, naming the page and the id.

## Sub-processor catalog

A site that documents a service processing personal data can keep the list of
its sub-processors in one checked file, `docs/_meta/subprocessors.yaml`
([ADR-0086](/adr/0086-subprocessor-catalog/)). The build validates it, publishes
it for agents and announces changes in a feed. You need no configuration: the
file is the switch.

> [!CAUTION]
> This is not legal advice. The toolkit provides the structure. The facts about
> each sub-processor, and the terms under which you may engage one, are yours,
> and your contract governs. The field set awaits review by data-protection
> counsel: do not call it DPA-ready on the toolkit's word.

**No file, no change.** Without `docs/_meta/subprocessors.yaml` the build
publishes nothing new and reports nothing. The toolkit ships no records. A file
that is empty, or holds an empty list (`[]`), is a valid catalog with no records:
the outputs are published, empty.

**The records.** Write a YAML list, one record per sub-processor:

```yaml
# docs/_meta/subprocessors.yaml
- id: northwind-hosting
  name: Northwind Hosting
  address: 1 Example Street, Amsterdam
  contact: privacy@northwind-hosting.example
  processing: Hosting of the production database and its backups.
  location: [NL, DE]
  location_note: Backups replicate to a second data centre in Frankfurt.
  responsibilities: Northwind operates the infrastructure; we configure access.
  since: 2024-03-01
  tom_classification: [physical-security]
```

| Field | Required | Value |
|---|---|---|
| `id` | yes | kebab case, unique in the file |
| `name` | yes | non-empty string |
| `address` | no | non-empty string |
| `contact` | no | non-empty string |
| `processing` | yes | non-empty string: what the sub-processor does |
| `location` | yes | non-empty list of ISO 3166-1 alpha-2 codes, upper case, no duplicates |
| `location_note` | no | non-empty string, for what a code cannot say |
| `responsibilities` | yes | non-empty string: who does what |
| `since` | yes | a date, `YYYY-MM-DD` |
| `until` | no | a date, `YYYY-MM-DD`, not before `since` |
| `external_references` | no | as on a page: `{ url, title }` or `{ type: biblio \| tool, id }` |
| `tom_classification` | no | as on a page: measure ids, resolved against the [measures catalog](#measures-catalog) |

Any other key is an error, so a typo such as `untill` cannot silently drop a
removal date. Only officially assigned country codes pass: `UK` and `EU` are
rejected (write `GB` for the United Kingdom).

**What the build publishes.** With a valid catalog the site serves:

- `api/subprocessors.json`: every record, with its references resolved, and a
  `changes` list with one `added` entry per `since` and one `removed` entry per
  `until`, newest first;
- `subprocessors.xml`: an RSS feed with one item per change.

`api/index.json` links both, as `_links.subprocessors` and
`_links.subprocessorFeed`. Neither output carries a build time, so the same
catalog publishes the same bytes on any day. A site that mounts its own route at
either path keeps it.

**Announcing a change.** Write a future `since` for a new sub-processor, or a
future `until` for one that is leaving. The next build puts the change in the
feed with that date, so readers see it before it takes effect.

> [!IMPORTANT]
> Whether the feed meets your contract's notice terms is for your counsel to
> decide. The feed is a channel, not the notice itself.

**Ending a sub-processor.** Set `until`; do not delete the record. Past
sub-processors stay in the document and in the feed history.

**Validation.** `pnpm validate:catalog` checks the file without a build. A bad
catalog fails the build too, before any page renders, with one error that lists
every problem. Each message names the file. A problem with one record also names
the record (or its position when the id is unusable) and, where one applies, the
field. Both report the same problems in the same words.

**Limits.**

- There is no field for the transfer mechanism (such as standard contractual
  clauses) yet.
- A catalog created while `astro dev` runs is picked up on the next restart.
- The human-readable list page follows the generated-section contract
  ([ADR-0087](/adr/0087-generated-section-contract/)) and ships separately.

## Page chrome

The page chrome is what surrounds a page's content: the sidebar, the metadata
blocks, the footer and the links to a page's other formats. Every option below
is optional, and a site that sets none gets the defaults. Moving from an
earlier release changes some of them; see
[the upgrade note](../migrations/page-chrome-defaults.md).

| Option | Default | What it does |
|--------|---------|--------------|
| `sidebar.collapsed` | `true` | Generated sidebar groups start closed. |
| `sidebar.titleIsIndex` | `false` | A group's label links to the group's index page. |
| `metadataBlocks.collapsed` | `true` | Related, external references and similar blocks start closed. |
| `footer.machineEntryPoints` | `{ label: 'Machine-readable' }` | The footer group of links to the surfaces the site serves. |
| `pageFormats.atom` | `true` | Each published, dated page gets an Atom entry and a link to it. |
| `repository` | unset | Adds a source link on each page. |

A wrong type or an unknown key throws at config time. The message starts with
`[dk-config]` and names the key.

### Sidebar groups

The generated sidebar starts every group closed, except the groups on the path
to the current page. Starlight opens those itself. To keep every group open:

```ts
sidebar: { collapsed: false },
```

`titleIsIndex` makes a group's label the link to the group's index page, drops
the separate index entry below it, and adds a chevron that opens and closes the
group. A group with no index page keeps the plain toggle. You can't set it with
`indexLabel`, because a group whose title is its index has no index entry to
label.

```ts
sidebar: { titleIsIndex: true },
```

A hub with more pages than its sidebar child cap (default 50) shows its
overview link and one "N pages" entry instead of its pages. Set the cap for the
site, a section or one hub; see [Cap large sidebar groups](./sidebar-child-cap.md).

```ts
sidebar: { childCap: 30, cappedLabel: 'All {count} pages' },
```

Such a hub with more pages than its page size (default 50) also splits its own
listing across `/<hub>/page/2/` onwards. Set the page size for the site, a
section or one hub; see [Page large hub listings](./paged-hub-listing.md).

```ts
hub: { pageSize: 25 },
```

`collapsed`, `titleIsIndex`, `childCap` and `cappedLabel` shape the sidebar the toolkit generates. A
sidebar you write yourself, through `sidebar: [...]` or `starlight.sidebar`, is
not reshaped: its groups, labels and order stay as you wrote them, and its
groups render with Starlight's plain toggle, unless you mark a group index
([below](#a-group-index-in-a-sidebar-you-write)).

### A group index in a sidebar you write

In a sidebar you write yourself, a group's label can link to the group's index
page too. Put the index page first in the group's `items` and mark it with
`attrs: { [GROUP_INDEX_ATTR]: '' }`, where `GROUP_INDEX_ATTR` is exported from
`@open-kitty/doc-toolkit/config` and is the attribute `data-dk-group-index`:

```ts
import { GROUP_INDEX_ATTR } from '@open-kitty/doc-toolkit/config';

// ...
sidebar: [
  {
    label: 'Handbook',
    items: [
      { label: 'Overview', slug: 'handbook', attrs: { [GROUP_INDEX_ATTR]: '' } },
      'handbook/method',
      {
        label: 'Sources',
        items: [
          { label: 'About the sources', slug: 'context/sources', attrs: { [GROUP_INDEX_ATTR]: '' } },
          'context/founding-brief',
        ],
      },
    ],
  },
],
```

The label "Handbook" then opens the `handbook` page, that page is not listed
again below it, and a separate chevron opens and closes the group, as with
`titleIsIndex`. The marked page need not be a folder's index: a group is what
you say it is. Nothing else in your sidebar changes. A group with no marked
item keeps the plain toggle, and previous and next links still pass through
the index page, with the label you gave the item.

The mark is read only on the first item of a group. On any other item, on a
top-level item or on a group, the build stops with a `[dk-config]` message that
names the item. See
[ADR-0091](../adr/0091-group-index-in-a-consumer-written-sidebar.md).

### Sidebar icons

A page or a section can show an icon in the sidebar. On a page, set
`sidebar.icon` in the frontmatter. On a section, set `icon` on its entry in
`docs/_meta/sections.yaml` or in the charter's `sections.entries`.

```yaml
# a page
sidebar:
  icon: fa-book

# docs/_meta/sections.yaml
- id: guides
  label: Guides
  icon: rocket
```

A name is `fa-<name>` for a Font Awesome solid icon, or a bare name for a
Starlight built-in icon. Use the icon's own name. The toolkit doesn't resolve
`fa-<name>` aliases, so an alias name fails the build.

The icon of a group comes from its section, or else from its index page. The
section's icon wins when both are set. A group's own index link doesn't repeat
the icon the group already shows.

An unknown name fails the build and `validate-frontmatter`, and the message
names the page or section. Only the icons you use reach the output, as inline
SVG hidden from assistive technology. There is no font file and no external
request.

A page that shows a Font Awesome icon carries one comment with the icon set's
CC BY 4.0 licence. The toolkit does this so the attribution travels with the
output. It isn't legal advice, so check the licence against your own use.

A sidebar you write yourself takes no icons. The build warns once if you author
any.

### Metadata blocks

The blocks under a page's content (Who is this for, Related, External
references and Glossary links used) start closed behind a control that shows
the label and a count, such as "Related (3)". They open by mouse or keyboard,
and also with scripts off. They start closed again on the next page, print open
and stay in search. To keep them open:

```ts
metadataBlocks: { collapsed: false },
```

On a hub page, the child cards come before the blocks. This order isn't an
option.

### Machine-readable links

The footer lists the surfaces the site serves, in this order: the LLM index,
the agent API, the content graph, RSS, the sitemap, the bibliography, the
scenarios and the OKF bundle. The toolkit detects what you mount from the
site's routes and never links a surface you don't serve. The sitemap also needs
`site` to be set, because `@astrojs/sitemap` writes nothing without it.

Rename the group, or remove it:

```ts
footer: { machineEntryPoints: { label: 'For machines' } },
// or
footer: { machineEntryPoints: false },
```

`false` removes the group only. A page's own format links stay.

Detection knows only the standard route paths. A route at a custom path, such
as an agent index mounted with another `indexPath`, isn't detected, so it isn't
linked.

The `<head>` carries the same feed links as the footer.
`<link rel="alternate">` tags for RSS and `llms.txt` follow what the site
serves. A site that sets `starlight.head` gets these links as well, because the
toolkit no longer puts them in the config's `head`. If that site added its own
RSS alternate, the page now has two. Setting `starlight.head` also replaces the
toolkit's own head entries, including the table-of-contents no-flash script and
the theme's font links, so copy those over or leave `head` alone.

A feed served as a static file, such as `public/rss.xml` or `public/llms.txt`,
isn't a route, so it gets no footer or head link and no `_links` entry. Serve it
from a route to get them.

The `agentIndexRoute` option `links` takes `pages`, `rss`, `bibliography`,
`scenarios` and the opt-in `mcp`. `mcp` is off by default. Detection decides
`llms` and `sitemap`.

### Page formats and the source link

Each published page links its JSON, OKF and Atom versions, in the footer and
the `<head>`. The links are pills under the spec-kitty theme and plain links
without it. Every published page has them, apart from the cases below. The JSON link
appears only when the site serves the per-page agent JSON route
(`/api/pages/[...slug].json`); without it, the page has no JSON link.

- Decks are the one exception. A deck has no footer links, because the deck
  layout renders no Starlight footer or head. Reach a deck through the OKF
  bundle at `okf/index.md`.
- A page with `agent: { discoverable: false }` has no JSON, OKF or Atom link.
  The files are still served. Only the links go.
- A draft, and a page outside the docs collection, has no format links.
- A published page with no date gets no Atom entry. The date is `updated` or
  `generated.at`.

Turn the Atom entries off with `pageFormats: { atom: false }`. The Atom link
carries `type=entry`. A static host picks the response `Content-Type` from the
`.xml` extension, so what the header says depends on the host.

What an Atom entry does and does not carry:

- **A site with no `site` has no Atom entries and no Atom links.** An Atom `id`
  must be a stable absolute IRI, and without `site` the only absolute URL is a
  localhost one, which is false. The build prints one warning naming `site`.
  Set `site` in `astro.config` to turn them on.
  The toolkit reads `site` when Astro sets up its integrations, so a `site` that
  another integration sets later is missed. Set it in `astro.config` itself.
- **An `.mdx` page has no `<content>`.** Its HTML isn't available to the route, so
  the entry holds the `title`, `summary` (the description) and the `alternate`
  link to the page. That is still a valid entry.
- **A local image becomes its alt text.** Astro leaves an image placeholder with no
  `src` in the rendered HTML, and a feed reader can't show it. The entry carries the
  image's `alt` text, or nothing when it has none. An `<img src>` is kept.
- **Characters XML 1.0 forbids are removed.** A form feed or an ANSI escape pasted
  into a page would make the document unparseable, so they are dropped from every
  Atom and RSS field.
- **The `id` is the page's absolute URL.** It changes when the domain, `base` or the
  page's slug changes, and a reader then treats the entry as a new one.

Set `repository` to add a `source` link to each page's file:

```ts
repository: {
  provider: 'github',          // 'github' | 'gitlab' | 'bitbucket'
  repo: 'my-org/my-site',      // owner/name
  branch: 'main',
  siteDir: 'website',          // optional: the site's folder in the repo
},
```

All of `provider`, `repo` and `branch` are required. `siteDir` is for a site
that isn't at the repository root. Only the three hosted services work. A
self-hosted GitHub or GitLab uses another origin, so it has no source link.

A generated page shows no source link, because its file isn't what an author
edits. The edit link for generated pages is tracked in
[#150](https://github.com/spec-kitty/doc-kitty/issues/150).

### Print control

`print: true` (in the starter configuration above) makes every page print
cleanly, and light from the dark theme. `printControl: true` adds a
**Print / Save as PDF** button to each page, and turns the print layer on with
it. When the page's section has its own PDF, a **Download section PDF** link
follows the button. Both are off by default.

```ts
printControl: true,
```

## Optional: Print documents and PDFs

Sections can opt into PDFs, and the whole site can too. The PDFs are printed
from the built site by `dockitty-pdf`. A section opts in with `pdf: true` in
`sections.yaml`, and the site sets defaults here. All of it is off by default.
Any PDF turns the print layer on.

```ts
pdf: {
  sections: false,   // the default for a section that authors no `pdf` key
  site: true,        // the whole-site PDF, /pdf/site.pdf
  exclude: { sections: ['changelog'], kinds: ['Persona'] },   // on top of decks, always out
},
```

See [Printing and PDF](./printing-and-pdf.md) for the section key, the print
routes, the commands and CI, and
[ADR-0081](../adr/0081-print-and-pdf-output-from-built-html-via-chromium.md) for
the decision.

## Optional: Diagrams

The `diagrams` option decides whether ```` ```mermaid ```` and ```` ```plantuml ````
blocks are drawn as diagrams.

- **`diagrams: true`** draws them.
- **Left out, or `diagrams: false`** (the default), shows them as code blocks.
  Nothing is drawn, in the build or in the browser.

`false` does not mean "render in the browser". Where a diagram is drawn is a
separate choice, the render mode, described below.

### Turn diagrams on

Add one line to the options from [step 3](#3-astroconfigmjs--wire-the-integrations):

```js
// astro.config.mjs
integrations: defineDocKittyIntegrations({
  title: 'My Docs',
  base: BASE,
  diagrams: true,
}),
```

Then write a Mermaid block in any page. The two `%%` lines are optional. They
give the diagram an accessible name and a caption:

````markdown
```mermaid
%% title: Request flow
%% description: The browser asks the server, and the server answers.
flowchart LR
  Browser --> Server
  Server --> Browser
```
````

Mermaid needs nothing else. Build, and the block is drawn.

Readers can expand any diagram to the full window with the button in its
top-right corner, and close it with Esc or a click outside it. Images in page
content expand the same way when clicked or focused and activated with Enter;
an image inside a link keeps its link. This needs no option and is on in every
site.

### Render modes

With `diagrams: true`, each build draws diagrams in one of two modes:

| Mode | What ships | Needs |
|---|---|---|
| **build** | An inline SVG in the page, drawn at build time. No diagram script is sent to the browser. | Playwright and its Chromium, installed where the build runs |
| **client** | The diagram source in the page plus one script that draws it in the browser. | Nothing extra |

The build picks the mode itself. When it finds a Playwright Chromium, it uses
build mode. Otherwise it uses client mode, so a build never fails for lack of a
browser. The toolkit does not install Playwright, so a fresh site uses client
mode until you add it.

To use build mode, add the `playwright` package to the site at exactly the
version the toolkit declares as its optional `playwright` peer (1.62.1 for this
release), then install its Chromium:

```sh
pnpm add playwright@1.62.1
pnpm exec playwright install --with-deps chromium
```

Keep that pin in step with the toolkit: when you bump the toolkit, read its
`playwright` peer and move yours to match. The package manager warns when the
two differ. Another version may draw diagrams differently from what the
toolkit was tested with, or look for a Chromium build you did not install.

To pin a mode, set `DK_DIAGRAM_BUILD_RENDER` in the build's environment:

- `DK_DIAGRAM_BUILD_RENDER=client` always uses client mode. `0`, `off`, `no`
  and `false` do the same.
- `DK_DIAGRAM_BUILD_RENDER=build` always uses build mode. `1`, `on`, `yes` and
  `true` do the same. A pinned build mode does not fall back: without Chromium,
  the build fails.
- Any other value is ignored: the build picks the mode as if the variable were
  not set.

Set `client` in a CI job that has no Chromium. The site then renders the same
way on every runner, whatever happens to be installed on it.

To check that a build-mode build drew every diagram, run this on its output:

```sh
pnpm exec dockitty-assert-diagrams dist
```

It reads every page in `dist` and fails when a diagram figure holds no `<svg>`,
or when the page still has a `mermaid` or `plantuml` code block, a client-mode
`<pre class="mermaid">`, a PlantUML error block, or a `plantuml.com` URL it would
load (a link to PlantUML's documentation is fine). It
skips redirect pages, which share their target's route. It exits 1 on a defect
and 2 on a usage error. A client-mode build fails it by design. The check reads
built pages only: it cannot tell whether a page you meant to publish was built.

### PlantUML

PlantUML blocks are drawn in build mode only. In client mode a
```` ```plantuml ```` block stays a code block.

Build mode sends each PlantUML block to a PlantUML server that you run, for
example the `plantuml/plantuml-server` container. Set its SVG endpoint in
`DK_PLANTUML_SERVER_URL`, including the trailing `/svg/`:

```sh
DK_DIAGRAM_BUILD_RENDER=build \
DK_PLANTUML_SERVER_URL=http://localhost:8091/svg/ \
astro build
```

When the variable is unset, the build uses `http://localhost:8091/svg/`. A
`plantuml.com` URL stops the build, because the public server would receive
your diagram source.

The build requests each diagram with Node's `fetch`:

- It does not follow a redirect, so the source reaches the configured server
  only. Set the variable to the server's final address.
- It ignores `HTTP_PROXY` and `HTTPS_PROXY`. If the server is only reachable
  through such a proxy, set `NODE_USE_ENV_PROXY=1` for the build.

#### Run the PlantUML service hardened

Run the service in the form below. doc-kitty's own CI and deploy use exactly
this form:

```yaml
# GitHub Actions: a job-level service
services:
  plantuml:
    image: plantuml/plantuml-server:jetty-v1.2026.9@sha256:065c66adc6728ba6dd353a29d4ada73f8358b68549a0f710c4bf46b43c103618
    ports:
      - 8091:8080
    env:
      PLANTUML_SECURITY_PROFILE: SANDBOX
```

```sh
# Anywhere else
docker run -d --name plantuml -p 127.0.0.1:8091:8080 \
  -e PLANTUML_SECURITY_PROFILE=SANDBOX \
  plantuml/plantuml-server:jetty-v1.2026.9@sha256:065c66adc6728ba6dd353a29d4ada73f8358b68549a0f710c4bf46b43c103618
```

- **Pinned by digest.** A tag such as `:jetty` moves when a new release is
  pushed, which silently changes your renderer. The digest fixes the exact
  image. To upgrade, take the new `jetty-v…` tag and its digest together.
- **`PLANTUML_SECURITY_PROFILE=SANDBOX`.** The server defaults to `INTERNET`,
  which lets a diagram fetch over http and https. A diagram with
  `!includeurl https://…`, or an `!include` of a URL, is then fetched while
  your site builds. `SANDBOX` makes PlantUML refuse every URL read and every
  local file read. Such a diagram renders as an error, and the build stops on
  it. Diagrams that include nothing render as before. If you rely on `!include`
  of local files, `SANDBOX` refuses those as well.

To check that your running service refuses remote includes, run this
against the `plantuml` container started above:

```sh
GATEWAY=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}' plantuml)
pnpm exec dockitty-assert-plantuml-no-remote-include \
  --server http://localhost:8091/svg/ \
  --canary-host "$GATEWAY" \
  --service-container plantuml
```

It starts a canary HTTP server on your machine and renders two fixture
diagrams that include it, one with `!includeurl` and one with `!include` of a
URL. It passes when both render as PlantUML errors and the canary receives no
request. First it checks that a plain diagram renders, so a server that is down
cannot pass. A refused include proves nothing if the service cannot reach the
canary anyway. `--canary-host` (the address the service uses to reach your
machine, here the Docker network gateway) and `--service-container` rule that
out: the check first runs `curl` inside the container against the canary, and
fails if the canary is unreachable from there. Leave both flags out only if you
accept a weaker result. Without them the canary sits at `127.0.0.1`, which
inside the container is the container itself, so even a server that would
fetch includes can pass. The check then prints a note that reachability was
not proven.

**Upgrading: the check now verifies the profile.** With `--service-container`,
the check also reads the container's `PLANTUML_SECURITY_PROFILE`, which must be
`SANDBOX`. A service that relied on the image default (`INTERNET`) used to pass
and now fails:

```text
assert-plantuml-no-remote-include: FAIL — opt-in unset (sandbox), but the service's PLANTUML_SECURITY_PROFILE is not set (the image default is INTERNET)
```

To fix it, set `PLANTUML_SECURITY_PROFILE=SANDBOX` on the service, as in the
blocks above. If the service really should fetch includes, declare that as
described in [Allowing external includes](#allowing-external-includes). A
missing variable counts as the image default, `INTERNET`. The check also fails
other settings it cannot read; see
[What the check verifies](#what-the-check-verifies-and-how-it-fails). Without
`--service-container`, a service left in allowlist mode is caught only when you
pass `--canary-host dk-canary --canary-port 18091`, and a real internet-mode
service looks sandboxed and passes. Always pass `--service-container`.

Before the build, also check that no diagram can reach the public
`plantuml.com` server:

```sh
pnpm exec dockitty-plantuml-guard --astro-config astro.config.mjs
```

It checks three things. The installed toolkit's PlantUML stage names no
`plantuml.com` URL and defaults to a self-hosted server. The server this build
will use (`DK_PLANTUML_SERVER_URL`, or that default) is not `plantuml.com`. The
site config names no `plantuml.com` URL; it is read as text, so the check needs
no installed site dependency. It exits 1 when a check fails and 2 on a usage
error.

A stricter setup also takes the network away from the container. For
example, put it on a Docker network created with `--internal`, and run the
build in a container on the same network. The security profile is the
control this guide relies on, and the check above proves it.

How the two modes are built, and why, is in
[Diagrams](../architecture/diagrams.md) and
[ADR-0040](../adr/0040-build-time-diagram-render-dual-mode.md).

#### Allowing external includes

**You need this only if a diagram uses `!include` or `!includeurl` with an
`http://` or `https://` address.** Bundled `<C4/...>` libraries, such as
`!include <C4/C4_Container>`, already render under `SANDBOX` and need no
opt-in.

By default the hardened service refuses every URL include. Turn that off only
when a diagram must fetch a remote include, such as an organisation-hosted
style or a shared macro library served over HTTP.

The toolkit never configures the service. You declare the intended mode in
your site, run the service in that mode yourself, and the include check
confirms the running service matches what you declared.

##### 1. Declare the entries

In `astro.config.mjs`:

```js
defineDocKittyIntegrations({
  // ...
  diagrams: true,
  plantumlAllowExternal: ['https://styles.example.org/plantuml/'],
});
```

Or, for one environment only:

```sh
export DK_PLANTUML_ALLOW_EXTERNAL='https://styles.example.org/plantuml/'
```

The setting takes exactly three values:

- **Unset** (the default): sandbox, unchanged. Nothing new is printed.
- **A list of URL prefixes**: allowlist mode. In the environment, join the
  entries with `;`.
- **`internet`**: any URL. Lowercase only; `INTERNET` is rejected.

The environment wins over the site setting.

Rules for an entry:

- **End with `/`.** PlantUML matches an entry as a raw string prefix, so
  `http://host` would also allow `http://host.evil.com`. A bare host, a host with a port, or a
  path without a trailing slash is refused with that example.
- **No `;` inside an entry.** `;` separates entries in the environment value
  and in the service's `PLANTUML_ALLOWLIST_URL`.
- **No `@`.** PlantUML never matches an entry that contains `@`, so it could
  not allow anything.
- **No default port (`:80` or `:443`) followed by `/`.** The build refuses
  such an entry. PlantUML strips `:80/` and `:443/` from an entry, slash
  included, so `https://docs.example.com:443/` becomes the bare prefix
  `https://docs.example.com`. That prefix also matches
  `https://docs.example.com.attacker.net/`. Write `https://docs.example.com/`
  instead.
- **Write the entries exactly as declared.** Use the same text in the site
  setting and in the service's `PLANTUML_ALLOWLIST_URL`. PlantUML trims and
  lowercases entries, but the include check compares the raw strings, so a
  differently written entry shows up as a mismatch.
- **No empty item in `PLANTUML_ALLOWLIST_URL`.** An empty item (for example
  `;https://…`) allows every URL, and the check fails it. One trailing `;` is
  fine.

##### 2. Run the service in allowlist mode

The service needs your entries and the canary entry. The canary is the check's
local test server: the check starts it on the machine where it runs and asks
the service to fetch from it. The canary entry is
`http://dk-canary:18091/dk-canary/allowed/`.

**The trade-off.** Verification needs the canary entry in the service's
allowlist, and `dk-canary` is the host the check runs on. So either the
service that renders your site keeps that entry permanently, or you verify a
twin: a second service with the same image and entries that you run only for
the check. A service that leaves the entry out cannot be verified: the check
fails it as `missing`.

The `--add-host` option lets the service reach the canary as `dk-canary`; its
`host-gateway` value needs Docker 20.10 or later.

```yaml
# GitHub Actions: a job-level service
services:
  plantuml:
    image: plantuml/plantuml-server:jetty-v1.2026.9@sha256:065c66adc6728ba6dd353a29d4ada73f8358b68549a0f710c4bf46b43c103618
    ports:
      - 8091:8080
    options: --add-host dk-canary:host-gateway
    env:
      PLANTUML_SECURITY_PROFILE: ALLOWLIST
      PLANTUML_ALLOWLIST_URL: "https://styles.example.org/plantuml/;http://dk-canary:18091/dk-canary/allowed/"
```

This is the block the toolkit's own `plantuml-allowlist` CI lane runs, with
your entry in place of the lane's.

```sh
# Anywhere else
docker run -d --name plantuml -p 127.0.0.1:8091:8080 \
  --add-host dk-canary:host-gateway \
  -e PLANTUML_SECURITY_PROFILE=ALLOWLIST \
  -e 'PLANTUML_ALLOWLIST_URL=https://styles.example.org/plantuml/;http://dk-canary:18091/dk-canary/allowed/' \
  plantuml/plantuml-server:jetty-v1.2026.9@sha256:065c66adc6728ba6dd353a29d4ada73f8358b68549a0f710c4bf46b43c103618
```

`PLANTUML_ALLOWLIST_URL` holds the entries separated by `;`. Set the profile
and the list as environment variables. Do not pass them as Java system
properties (`-DPLANTUML_SECURITY_PROFILE` and similar in `JAVA_OPTS`, or as
arguments after the image name) or in a property file named by
`PLANTUML_PROPERTY_FILE`: they can override the environment, the check cannot
read them, and it fails closed. See
[What the check verifies](#what-the-check-verifies-and-how-it-fails) for the
exact names.

##### 3. Verify the service

Use this command, not the sandbox one above. Each mode needs its own:

- **Unset (sandbox):** the command under
  [Run the PlantUML service hardened](#run-the-plantuml-service-hardened).
- **Allowlist:** the command below.
- **Internet:** the command below too; see [Internet mode](#internet-mode).

`--service-container` is mandatory for allowlist and internet modes: without it
the check fails. After `pnpm install`, run:

```sh
pnpm exec dockitty-assert-plantuml-no-remote-include \
  --astro-config astro.config.mjs \
  --server http://localhost:8091/svg/ \
  --canary-host dk-canary --canary-port 18091 \
  --service-container plantuml
```

The check prints `declared: allowlist (from site configuration): …`, fetches
the canary's allowed path, shows that the denied path is reachable and
refused, and reads the container's `PLANTUML_SECURITY_PROFILE` and
`PLANTUML_ALLOWLIST_URL` with `docker inspect`. It passes when the list equals
your entries plus the canary entry. The last line before `OK` is the verdict:

```text
assert-plantuml-no-remote-include: verdict: declared allowlist, observed allowlist
```

It never requests your own entries, so whether those hosts are up is outside
the check. To see what will be verified without touching the service, add
`--print-declared`. It prints the declared mode and entries as one JSON line.

Always pass `--astro-config`. It evaluates your site config to read
`plantumlAllowExternal`, so it needs the site's dependencies installed. Without
it the check reads only `DK_PLANTUML_ALLOW_EXTERNAL`, and a value set only in
`astro.config.mjs` goes unseen: the check then runs as if the opt-in were
unset and can pass.

The build prints which entries you declared and the verify command (fill in the
placeholders), so you can copy it. The build cannot see the service.

##### Inspectable services only

If your service is not an inspectable Docker container, you cannot use these
modes yet: stay on `SANDBOX`. Allowlist and internet modes need
`--service-container`, because the check reads the service's configuration
with `docker inspect`. A service on Kubernetes, a plain jar or a remote server
cannot pass either mode. Letting an operator assert the allowlist instead is a
planned follow-up ([#287](https://github.com/spec-kitty/doc-kitty/issues/287)).

##### What the check verifies and how it fails

With `--service-container`, the check reads the container with
`docker inspect --type container` and fails closed on anything it cannot read.
This is a behaviour change: a service the check used to pass can now fail.
In every mode it fails when:

- **The profile is wrong.** In sandbox mode the container's
  `PLANTUML_SECURITY_PROFILE` must be exactly `SANDBOX`. It is missing or
  not `SANDBOX`: set it, or declare the opt-in. Allowlist and internet modes
  need `ALLOWLIST` and `INTERNET`.
- **A security setting hides in Java options.** The names that fail are
  `plantuml.security.profile`, `plantuml.allowlist.url`,
  `plantuml.property.file` and `plantuml.include.path`. The check matches them
  case-insensitively, with `.` or `_` between the words, as `-D` properties
  anywhere in a Java-options environment value or on the container's command
  line, and as environment keys named `plantuml.*`. Move the setting into
  `PLANTUML_SECURITY_PROFILE` or `PLANTUML_ALLOWLIST_URL`. Tuning does not
  fail: `-DPLANTUML_LIMIT_SIZE=8192` is fine.
- **A property file is set.** A non-empty `PLANTUML_PROPERTY_FILE` fails,
  because the server loads it after the profile and it can override the
  profile and the allowlist.
- **A Java `@argfile` is present.** A word such as `@args.txt` in a
  Java-options value or on the command line fails, because the file can hold
  any `-D` property and the check cannot read it. Put the options in the two
  environment variables.
- **`--server` points at a port the container does not publish.** When the
  `--server` host is local, the container must publish that port on a
  matching address: all addresses (`0.0.0.0` or `::`, which is what
  `-p 8091:8080` does) or the literal address in `--server`. With
  `localhost`, any loopback address matches. `0.0.0.0` and `::ffff:127.0.0.1`
  count as local. Without this, the check would read one container and test
  another service. `-p 127.0.0.1:8091:8080` works with
  `--server http://127.0.0.1:8091/svg/`, and with `localhost`.
- **A flag has an empty value.** `--service-container ""` exits with code 2
  instead of being ignored. The same holds for every flag that takes a value.

Two cases pass with a note that the service identity was not verified: a
`--server` host that is not local (such as a Docker network name), and a
container on host networking (`--network host`), which publishes no ports.

The check does not read mounted files (for example Jetty `start.d`) or the
image's own entrypoint script. It trusts them.

##### What you accept

- **Requests reach those URLs.** The service fetches the declared includes
  while your site builds, so the build depends on those hosts being up.
- **Local-file reads are relaxed.** Allowlist and internet modes also loosen
  PlantUML's local-file reads, which `SANDBOX` refuses. PlantUML describes its
  allowlist profile only as "some local resource may be accessible"; which
  files a diagram can then read depends on the PlantUML version and its
  settings, so treat the service's file system as readable by diagrams.
- **Redirects.** In the pinned image, a redirect from an allowed entry to a
  URL outside the list was not followed. The check still fails if the service
  follows one.

##### Internet mode

Set `plantumlAllowExternal: 'internet'` (or
`DK_PLANTUML_ALLOW_EXTERNAL=internet`) and run the service with
`PLANTUML_SECURITY_PROFILE: INTERNET`. The build warns on every run, and the
check warns on a passing run: the service may fetch any URL, including
internal networks and cloud metadata endpoints. Use an allowlist instead unless
you need that.

```yaml
# GitHub Actions: a job-level service, internet mode
services:
  plantuml:
    image: plantuml/plantuml-server:jetty-v1.2026.9@sha256:065c66adc6728ba6dd353a29d4ada73f8358b68549a0f710c4bf46b43c103618
    ports:
      - 8091:8080
    env:
      PLANTUML_SECURITY_PROFILE: INTERNET
```

Verify with the command above, `--service-container` included. The check reads
the container's `PLANTUML_SECURITY_PROFILE` and requires `INTERNET`. A real
internet-mode service refuses the check's private canary, so the canary lines
are information only, and the check does not prove the service reaches the
internet.

##### Turn it off

Remove `plantumlAllowExternal` from the site configuration, unset
`DK_PLANTUML_ALLOW_EXTERNAL`, and return the service to
`PLANTUML_SECURITY_PROFILE: SANDBOX` with no allowlist variable. There is no
environment off-switch: `DK_PLANTUML_ALLOW_EXTERNAL=""` counts as unset, so a
site allowlist still applies. Remove the site option.

Then verify with the sandbox command under
[Run the PlantUML service hardened](#run-the-plantuml-service-hardened),
`--service-container` included. It passes only when the service refuses remote
includes and its profile is `SANDBOX`.

## Optional: Schematic pages

A Schematic page documents a JSON or YAML schema. There is no option to set.
Write a page with `kind: Schematic` and point `schematic_path` at the schema,
relative to the project root:

```yaml
---
title: Lane
description: The lane object that a work package moves through.
kind: Schematic
schematic_path: schemas/lane.yaml
---
```

The path must stay inside the project root; a symlink that leaves it is
refused. Your Markdown is the body. The toolkit adds the schema description
before it, then `## Diagram`, `## Properties` (one `###` per object type
reached through `$ref`) and `## Source`. If you write a `##` heading with one
of those names, yours replaces the generated section.

The toolkit reads `.json`, `.yaml` and `.yml` files by extension. A `$ref`
inside the file, or to another file in the project root, is followed. A URL
`$ref` renders as a link.

A wrong path, a file that does not parse, a file that is not a schema, or a
`$ref` that does not resolve stops the build with a `[dk-schematic]` error.

The `## Diagram` section appears only when `diagrams` is on in build mode,
which needs the PlantUML service described above. In client mode the section is
omitted and the rest of the page is unchanged.

The schema file is published byte for byte next to the page: the page at
`/reference/lane/` links `/reference/lane.yaml`. A draft page publishes
nothing, and the OKF export sets `resource` to the published file. See
[ADR-0067](../adr/0067-schematic-pages-reference-a-schema.md).

## Optional: GitHub alerts

Docs read both on GitHub and on the site often use GitHub's alert syntax. Set
`githubAlerts: true` to render it as Starlight asides:

```js
defineDocKittyIntegrations({
  // …
  githubAlerts: true,
});
```

```md
> [!WARNING]
> Back up the database first.
```

| GitHub alert | Renders as |
|---|---|
| `[!NOTE]` | note aside |
| `[!TIP]` | tip aside |
| `[!IMPORTANT]` | note aside titled "Important" |
| `[!WARNING]` | caution aside titled "Warning" |
| `[!CAUTION]` | danger aside titled "Caution" |

These are the same native asides `:::note` and the Markua callouts produce, so
they share the theme and the accessible name. NOTE and TIP keep Starlight's
own title, which follows the page language. The other three take GitHub's
label, in English, so the reader sees the word the author wrote.

The rules follow GitHub. The marker must be the first line of the blockquote
and stand alone on it; the case does not matter. Only a blockquote at the top
level of the page counts. Everything else stays a blockquote: a plain quote, an
unknown marker such as `[!DANGER]`, a marker with text after it on the same
line, a marker with no body, and a quote inside a list or another quote. The
option does nothing on a `kind: Presentation` page, because a deck does not load
the aside styles. With the option off, which is the default, every blockquote
renders as before. See
[ADR-0068](../adr/0068-github-alerts-as-starlight-asides.md).

## Optional: OpenAPI reference pages

Set the `openapi` option to build versioned API reference pages from OpenAPI 3.x
files. It needs two optional peers, `starlight-openapi` and
`@astrojs/markdown-satteri`, which you install and import yourself. See
[Publish OpenAPI reference pages](./openapi-reference.md).

## Optional: Gherkin feature pages

If your repository keeps behaviour specs in Gherkin `.feature` files, the
`gherkin` option can publish each feature as a `kind: Specification` page, and
render Gherkin inside any page: a ```` ```gherkin ```` fence as a structured
scenario, and a `::gherkin{src="…"}` directive as an include of a `.feature`
file. It is off unless you set it, and with it unset the build is unchanged. The
design is in [ADR-0046](../adr/0046-gherkin-feature-pages.md),
[ADR-0051](../adr/0051-gherkin-in-any-page.md) and
[Gherkin feature pages](../architecture/gherkin-pages.md); how to write the files
and the fences is in [Authoring behaviour specs](./authoring.md#authoring-behaviour-specs)
and [Gherkin in any page](./authoring.md#gherkin-in-any-page).

The option takes `true` or an object:

```js
// astro.config.mjs (inside defineDocKittyIntegrations({ … }))

// Fences only: fences render, no generated pages, and every include is refused.
gherkin: true,

// Generated pages, fences and includes:
gherkin: {
  sources: ['../features'],    // walked for *.feature, relative to the site root
  section: 'behaviour',        // default; pages land in docs/behaviour/
  includeRoots: ['../features', '../tests/scenarios'], // default: sources
  sourceRoot: '..',            // report source paths relative to the repo root
  sourceUrlPrefix: 'https://github.com/you/repo/blob/main/',
  titles: { hr: 'HR' },        // hub title for ../features/hr/ (default: "Hr")
  defaultGlossaryContext: { shipping: 'shipping', hr: 'hr' }, // glossary context by folder
  lint: { imperativeSteps: true }, // warn about steps that script the UI
},
```

| Key | Default | What it does |
|-----|---------|--------------|
| `fences` | `true` | Renders ```` ```gherkin ```` fences and `::gherkin` includes on your pages. `false` leaves fences as code blocks and includes as literal text, so `{ sources, fences: false }` publishes generated pages and leaves authored pages exactly as before. |
| `includeRoots` | `sources`, else none | The only directories a `::gherkin{src=…}` include may read, relative to the site root. They must be relative paths. An include's `src` is relative to the project root, not to the page, and must sit inside one of these roots. With none (`gherkin: true` turns on fences only), every include fails the build: at the end of `astro build`, and in `astro dev` it is logged and the page fails to render. A root that does not exist is reported by each include whose `src` lies below it, not at startup, so a site with no such include builds with it. An include reads only `.feature` files. |
| `sources` | none | Directories walked recursively for `*.feature`, relative to the site root (`process.cwd()`). Setting it turns on generated pages and the `behaviour` section. Dot-directories and `node_modules` are skipped. A missing directory fails the build. |
| `section` | `behaviour` | The folder under your docs directory the pages are generated into. It must be a single folder name and can't be `glossary` or `_meta`. Only valid with `sources`. |
| `sourceRoot` | the site root | The directory each page's `sources:` path is relative to. Set `'..'` when the site lives in a sub-package and the features are elsewhere in the repo. |
| `sourceUrlPrefix` | none | Prefixed verbatim to that path, so `sources:` links to the file in your repository browser. Without it, `sources:` holds the bare relative path. An include's source line links the same way. |
| `allowEmpty` | `false` | Lets the build remove the generated pages when no source yields a feature. Leave it off unless you removed the features on purpose. Must be `true` or `false`, and only valid with `sources`. |
| `titles` | none | Hub titles by source directory, for names a directory can't spell: `{ hr: 'HR', 'shipping/edi': 'EDI messages' }`. A key is the directory relative to its source, as written on disk; the title replaces the directory name in the hub and its sidebar group. A key that matches no directory with a feature warns. Keys must be plain relative paths and titles non-blank strings. Only valid with `sources`. |
| `defaultGlossaryContext` | none | The glossary context of every generated page under a source directory, so features need no `@dk:context` tag: `{ shipping: 'shipping', 'shipping/eu': 'customs' }`. A key is a directory relative to its source, written like a `titles` key, and covers its subdirectories; the longest matching key wins, compared by whole folder name. A feature's own `@dk:context` tag wins over it. Generated pages only. Only valid with `sources`. See [Gherkin: glossary context by folder](#gherkin-glossary-context-by-folder). |
| `lint` | none (off) | Warn-only authoring lints. Today it holds one key, `imperativeSteps`: `false` (the default), `true`, or `{ verbs, extend, keywords }`. It never fails a build or changes a page. See [Gherkin: the imperative-step lint](#gherkin-the-imperative-step-lint). |
| `results` | none | A Cucumber report (Messages NDJSON or JSON) whose results are shown next to every scenario rendered from a `.feature` file. A path relative to the site root, or `{ report, root, required }` with `root` the directory Cucumber ran in and `required` a boolean (see below). See [Gherkin: test results](#gherkin-test-results). |
| `results.required` | `true` | Whether a missing report fails the build when the `CI` environment variable is set. Set `false` for preview or docs-only jobs that never run the tests. Must be `true` or `false`. |

An unknown key, a non-boolean `fences`, `section`, `allowEmpty`, `titles` or
`defaultGlossaryContext` without `sources`, a malformed `lint`, and any value
other than `true` or an object (including `false`) fail the build.

**Existing `{ sources }` sites:** from this release, ```` ```gherkin ```` fences on
your authored pages render as scenarios too. Add `raw` to a fence's info string
(```` ```gherkin raw ````) to keep it as code, or set `fences: false`. A
`::gherkin{…}` line, which used to print as text, is now an include read from
`includeRoots` (by default your `sources`). Generated pages show quoted
arguments, in step text and table cells, as code, so regenerate them once: until then the `--check` gate reports
the drift.

What happens on each build and dev-server start with `sources`:

- Every `.feature` is parsed once. A syntax error fails the build with
  `[dk-gherkin] <path>:<line>:<col>`, listing every error in every file.
- One page per feature (drafts included) and one hub per directory that holds a
  feature are written into `docs/<section>/`, and pages whose source is gone are
  removed. A directory whose features are all drafts gets a draft hub: it is built
  only when drafts are, and no published hub links it. The hub file is the
  first entry of `indexBasename` (`README.md` by default). A feature file named
  `index.feature` is rejected on any setting.
- The section belongs to the generator. Any file in it without the generator's
  `generated.by` stamp fails the build, so don't point `section` at an authored
  folder.
- If no source yields a feature and generated pages already exist, the build
  stops and removes nothing. The usual cause is a source directory that is not
  checked out, such as a git submodule that was never initialised: run
  `git submodule update --init`. If you did remove the features, set
  `allowEmpty: true` for one build to delete the pages, then remove the setting.
  A first run with no pages, and a set where only some directories are empty, are
  not affected.

Register the section so it gets a label, a sidebar group and its
`type: Specification`. Add an entry wherever your section registry lives, under
`sections.entries` in `docs/_meta/charter.yaml` (step 8) or in a legacy
`docs/_meta/sections.yaml`:

```yaml
- { id: behaviour, label: Behaviour, order: 38, type: Specification }
```

**Commit the generated pages.** The bare-Node gates (frontmatter, links) read
files on disk, and reviewers see how a spec change changes the page. Then guard
them in CI with the `--check` mode of `dockitty-generate-feature-pages`, which
writes nothing and exits 1 when the committed pages differ from the sources. The
script reads your index names from `astro.config.mjs`, so you do not pass
`--index-basename`:

```sh
# Regenerate locally without a build:
pnpm exec dockitty-generate-feature-pages --sources ../features --docs docs \
  --section behaviour --source-root .. \
  --source-url-prefix https://github.com/you/repo/blob/main/ --titles hr=HR \
  --default-glossary-context shipping=shipping --default-glossary-context hr=hr

# CI drift gate (same flags, plus --check):
pnpm exec dockitty-generate-feature-pages --sources ../features --docs docs \
  --section behaviour --source-root .. \
  --source-url-prefix https://github.com/you/repo/blob/main/ --titles hr=HR \
  --default-glossary-context shipping=shipping --default-glossary-context hr=hr --check
```

Run it from the site directory, or pass `--root <site dir>`; every other path is
relative to that root. `--help` (or `-h`) prints the flags. `--check` lists each `added`, `changed`, `stale` or
`authored` path it finds. Add `--allow-empty` to remove the pages when no source
yields a feature, the command-line twin of `allowEmpty`. Pass one
`--titles <dir>=<title>` per entry of `titles`, and quote a title with spaces:
`--titles "shipping/edi=EDI messages"`. Pass one
`--default-glossary-context <dir>=<context>` per entry of
`defaultGlossaryContext`. A value without `=`, or a directory given twice, is a
usage error and exits 1. There is no flag for `lint`, because it never changes a
page. `--check` is not affected:
with empty sources and pages present it already exits 1 and lists them as `stale`.

To turn the feature off, remove the option **and** delete `docs/<section>/`.
Removing only the option leaves the last generated pages in place, still building
as ordinary content.

### Gherkin: glossary context by folder

`gherkin.defaultGlossaryContext` gives every generated page under a source
directory its `glossary_context`, so you declare a context once per folder
instead of tagging each feature
([ADR-0061](../adr/0061-gherkin-authoring-aids.md)).

```js
gherkin: {
  sources: ['features'],
  defaultGlossaryContext: { shipping: 'shipping', 'shipping/eu': 'customs', hr: 'hr' },
},
```

- **Matching.** A key covers its directory and every directory below it. The
  key that names the longest matching path wins, compared by whole folder name:
  `features/shipping/eu/b.feature` gets `customs`, `features/shipping/a.feature`
  gets `shipping`, and a key `ship` does not match `shipping/`. With several
  `sources`, a key applies under each of them.
- **Precedence.** A feature's own `@dk:context` tag wins, then the folder
  default, then none. An empty `@dk:context=` still warns, and the folder
  default applies. A feature in a folder no key covers is generated exactly as
  without the option.
- **Generated pages only.** The value is written into the page's frontmatter.
  Authored pages, fences and includes are not affected.
- **CLI twin.** Pass the same map to the drift gate as repeated
  `--default-glossary-context <dir>=<context>` flags, or `--check` reports
  drift.
- **Warnings.** A key that matches no directory holding a feature warns
  `gherkin.defaultGlossaryContext key "<key>" matches no source directory with a
  feature; ignored`, in the build and the CLI. When
  `.contextive/definitions.yaml` is present, the site build also warns about a
  page whose context, from the map or a tag, is not a context there, and names
  where the value came from. The CLI does not run that check.
- **Regenerating.** The generator stamp covers the `.feature` bytes only. A
  change to the map alone rewrites `glossary_context` but keeps `generated.at`.

### Gherkin: the imperative-step lint

`gherkin.lint.imperativeSteps` prints a build warning for each Given or When
step that describes user-interface mechanics instead of behaviour
([ADR-0061](../adr/0061-gherkin-authoring-aids.md)). It is off by default and
warn-only: it never fails a build and never changes a generated page. Which
phrases it flags, and how to silence a deliberate case, is in
[Write declarative scenarios](./authoring.md#write-declarative-scenarios).

```js
gherkin: {
  sources: ['features'],
  lint: {
    imperativeSteps: true,
    // or: { extend: ['select'], keywords: ['context', 'action', 'outcome'] }
  },
},
```

| Form | Effect |
|------|--------|
| `false` or absent | Off. |
| `true` | The built-in phrase list, on `context` (Given) and `action` (When) steps. `And`, `But` and `*` take the type of the step before them. |
| `{ verbs: [...] }` | Replaces the built-in list with your words or phrases. |
| `{ extend: [...] }` | Appends your words or phrases to the effective list. |
| `{ keywords: [...] }` | Replaces the scope with one or more of `context`, `action` and `outcome`. An empty list is refused, because it would check no step. |

- **Entries are plain words or phrases**, never regular expressions. The first
  word matches in any common inflection (`select`, `selects`, `selected`,
  `selecting`), whole words only. An unknown key, a blank entry, an unknown
  keyword type, or `verbs: []` with nothing to `extend` fails the build.
- **Where it runs.** On generated feature pages, while they are generated, and
  on ```` ```gherkin ```` fences when their page renders. Includes and
  ```` ```gherkin raw ```` fences are not checked. `dockitty-generate-feature-pages`
  and `--check` do not check, so the warnings appear in the site build log only.
- **English only.** A feature declared `# language: nl` (or any language other
  than `en` or `en-*`) is skipped, so no warning there does not mean the steps
  are declarative.
- **Fences on a cache hit.** A fence is checked when its page renders. A page
  the content layer serves from its cache, as after a dev-server restart, prints
  no warnings. Generated pages are checked on every run.

### In-page Gherkin: errors and caching

A fence that does not parse, or an include whose file, scenario or tag cannot be
found, fails `astro build` with a `[dk-gherkin] <page>:<line>` error that lists
every broken page. Astro's content loader on its own only logs a page's render
error and builds the page empty, so the toolkit collects these errors and fails
the build in `astro:build:done`.

- **A broken page is never served from the content cache.** In a collection
  loaded by `docKittyDocsLoader`, a page whose Gherkin failed is rendered again
  on every later build, so building again, building after `astro sync` or
  `astro check`, and restarting the dev server all show the error again until
  the page is fixed. Only the broken pages re-render.
- **Other collections: the cache is reset after a failure.** For a page in a
  collection on another loader (such as Astro's plain `glob()`), a failed build
  deletes the content layer's data store (`<cacheDir>/data-store.json`, by
  default `node_modules/.astro/data-store.json`), so the next build re-renders
  every page and fails again; that build is a full one. Running `astro sync` or
  `astro check` before `astro build` is not covered there: the build can pass
  with the page empty. Load such pages with `docKittyDocsLoader` if you run a
  sync first.
- **Changing an included file re-renders the pages that include it**, in a build
  and in the dev server, even though their own text did not change (this too
  needs `docKittyDocsLoader`).

### Gherkin: test results

`gherkin.results` shows each scenario's last result from the Cucumber report your
CI writes ([ADR-0055](../adr/0055-gherkin-scenario-results.md); what readers see is
in [Show test results](./authoring.md#show-test-results)).

```js
gherkin: {
  sources: ['../features'],
  sourceRoot: '..',
  // Cucumber ran in the repo root, so its URIs are relative to '..':
  results: { report: '../reports/cucumber.ndjson', root: '..' },
},
```

- **Produce the report before the docs build**, in the same CI job or as a
  downloaded artifact: `cucumber-js --format message:reports/cucumber.ndjson`
  (cucumber-jvm: `--plugin message:reports/cucumber.ndjson`). Cucumber JSON
  (`--format json`) also works. Use one report: merge the reports of several runs
  first.
- **`root` is where Cucumber ran.** Relative URIs in the report resolve against
  it. A report with absolute paths from another machine is matched by the end of
  each path, when exactly one file matches.
- **A missing report** logs `[dk-gherkin] gherkin.results report not found` and the
  site builds without results, on your machine. **When the `CI` environment
  variable is set** (not empty, `false` or `0`, in any letter case), a missing
  report fails the build instead, and the message names the report and the
  opt-out. Produce the report in the same job, as above, rather than committing it.
  For a preview or docs-only job that never runs the tests, set
  `gherkin: { results: { report: 'reports/cucumber.ndjson', required: false } }`
  and the job warns as it does locally. **An unreadable one** (not a file, over 64 MiB, not
  a Cucumber report) fails the build, naming the report and line.
- **A stale report** (made from another version of a file) shows no result for that
  file and logs a warning naming it. A single-scenario include shows "Results not shown" on its result line. Run the tests and the docs build from the same
  commit.
- **Generated pages are unaffected on disk.** Results are added when a page
  renders, so committed pages and the `--check` gate do not change.
- **The scenario index:** the injected `/api/scenarios.json` carries the results
  too. If you mount `scenarioIndexRoute` yourself, pass the same value to
  `scenarioIndexRoute({ results })`. A route of your own that omits `results` while `gherkin.results` is set logs
  one warning per build or dev server run, naming the route file and the value to pass.
  In `astro dev` it appears once per dev-server run, not again when the config reloads.
- **Freshness:** with `docKittyDocsLoader`, a changed report re-renders the pages
  that show results, in a build and in the dev server.
- **Keep the report out of `public/`.** It holds failure messages and paths; only
  status words reach your pages.

## Optional: Kitty packs

doc-kitty can read Spec Kitty packs (a directory holding a `pack.yaml`) through
one reader pinned to the charter's packs contract. Pack pages arrive with #338.
This release ships the reader, a command that prints what it reads, and the two
options that say which contract the packs were checked against. The design is in
[ADR-0079](../adr/0079-kitty-packs-through-a-charter-contract-reader.md) and
[Kitty packs](../architecture/packs.md).

### Inspect a pack

`dockitty-read-pack` prints the model doc-kitty reads from one pack directory:
its identity, the README's title and sections, presets, policy, the inventory
per kind and where it came from, the manifest's verified state, and warnings.

```bash
pnpm exec dockitty-read-pack packs/qa
pnpm exec dockitty-read-pack packs/qa --json --charter-lock charter.lock.yaml
```

Every path must sit inside the repository root: the nearest directory holding
`.git`, or `--repo-root <dir>`, which also sets what the model's `path` is
relative to. For a pack checked out next to your site, pass `--repo-root ..`.
It exits 0 when it prints a model, even with warnings. It exits 2 for a usage
error, a path outside the repository root, a directory without a `pack.yaml`, or
a contract snapshot whose lock fails. `--contract <dir>` reads with another
snapshot.

### Pin the contract

```js
defineDocKittyIntegrations({
  packs: {
    charterLock: '../charter.lock.yaml',
    // contract: '../packs-contract', // only to read with another snapshot
  },
});
```

- `charterLock`: your pin file, a YAML file whose `commit` key names the charter
  commit your packs are checked against (the shape of open-packs'
  `charter.lock.yaml`). When it names another commit than the contract doc-kitty
  reads with, each pack gets a `charter-lock-mismatch` warning, and the model
  records both commits. The file need not exist when the config loads; a missing
  one is a warning.
- `contract`: a contract snapshot directory in doc-kitty's layout
  (`file-kinds.yaml`, `schemas/`, `conformance/` and `contract.lock.json`), to
  read with a newer contract than the one doc-kitty ships. Its lock is checked
  when the config loads.

Both paths resolve against the site root. The option is checked when the config
loads: an unknown key, a value that is not a path, or a snapshot whose files do
not match its lock fails the build with a `[dk-packs]` error. This release
accepts only these two keys; the pack-page keys come with #338.

doc-kitty ships the contract at the charter's `contract-packs-v0.1.0-rc.3`
release. It never fetches a contract during a build.

A `contract` snapshot's lock may only name files inside the snapshot. A key with
a `..` segment, a leading `/` or a backslash fails the build with a `[dk-packs]`
error that names the key.

A pack's manifest counts as verified only when its own `manifest_hash` matches
the RFC 8785 recomputation, as well as its membership and every constituent's
hash. A pack whose manifest was edited by hand after it was generated reads with
a `manifest-own-hash-mismatch` warning, and its inventory comes from the file
walk.

## Optional: Using the skills with a coding assistant

The toolkit package ships three agent skills, based on Common Docs, that teach a
coding assistant your docs tree and the toolkit's `dockitty-*` commands:

- `doc-kitty-find`: locate the file that answers a question, or the gap where
  one should exist, from metadata and the agent index;
- `doc-kitty-write`: write the content of one page, with correct frontmatter;
- `doc-kitty-scaffold`: create the standard `docs/` structure, each section
  indexed by its `README.md`.

They need no Spec Kitty. Installing the package does not place them: run
`dockitty-skills` from your project root when you want them.

```bash
pnpm exec dockitty-skills install --harness claude   # .claude/skills/
pnpm exec dockitty-skills install --harness agents   # .agents/skills/
pnpm exec dockitty-skills check --harness claude     # current, stale, drifted, missing, foreign or orphaned
pnpm exec dockitty-skills remove --harness claude
```

`--target <dir>` installs into any other skill directory, and `--dry-run` shows
what `install` or `remove` would do. Each installed skill carries a
`.dockitty-skill.json` marker. The command never writes over or removes a
directory it did not install, and it keeps a copy you edited unless you pass
`--force-owned`. After a toolkit upgrade, `check` reports `stale`; run `install`
again. If the new version no longer ships a skill you installed, `check` reports
that copy `orphaned`, and `remove` deletes it along with the others.
`pnpm exec dockitty-skills --help` lists every option.

To place them by hand instead, copy each directory from
`node_modules/@open-kitty/doc-toolkit/skills/` into your assistant's skill
directory. A hand copy has no marker, so `dockitty-skills` treats it as
`foreign` and never writes over or removes it.

There is no convert skill. To bring an existing docs tree into the convention,
follow [Adopting the toolkit](./adopting.md).

## Internal environment names

DocKitty passes fourteen settings between its own parts through environment
variables: `DK_INDEX_BASENAME`, `DK_GHERKIN_RESULTS`, `DK_GHERKIN_ROUTE`,
`DK_PUBLISH_DRAFTS_RESOLVED`, `DK_DOCS_ROOT`, `DK_MARKUA`, `DK_EXCLUDE`,
`DK_OPENAPI`, `DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED`, `DK_CHROME_OPTIONS`,
`DK_SERVED_SURFACES`, `DK_PDF_OPTIONS`, `DK_TOM_ANNEX` and `DK_HUB_DATA`.
DocKitty sets these for its own use; never set them by hand. DocKitty clears any
value you set when the config loads. Set the matching option on
`defineDocKittyIntegrations` instead.
([ADR-0057](../adr/0057-internal-env-handoff-seam.md) explains the design.)

## Upgrading from 0.3.0

Toolkit 0.4.0 moves to Astro 7, Starlight 0.42 and Node 22.22. Follow the
[0.3 to 0.4 migration guide](../migrations/0.3-to-0.4.md).

## Upgrading from 0.2.0

The release after 0.2.0 is 0.3.0. These are the changes you may notice:

- **Links you already wrote as site routes keep working.** You need no change.
- **The source link check also reads reference-style definitions.** A
  `[label]: target` line whose target does not exist is now reported, on every
  root. Nothing else changes for a root you do not pass `--strict`. If your docs
  are built as a site, add `--strict`: the check then agrees with the built-link
  gate, and it reports links the build cannot rewrite, such as a link to a file
  that is not a page, a path that leaves the docs folder, a folder with no index
  page, and a link to a draft. Expect new reports the first time you run it.
- **Glossary pages may be renamed.** If your `indexBasename` does not contain
  `index`, the generated glossary pages are now named with your first index name
  (`README.md` for the default). The build removes an old `index.md` page only when
  it is the generator's own output: the right `kind`, exactly the generator's
  frontmatter keys, and content identical to the page the generator just wrote. When
  the glossary source has not changed since your last build, the old pages go
  without a message. When it has changed, the old pages whose content changed
  stay, and the build warns for each. Delete them. A page with the generator's `kind` but
  other keys is also kept with a warning, and so is a page with the generator's keys
  and different content. A page of a different `kind` stays with no warning. Two
  kinds of old page also stay, with no message: a page in the folder of a context
  that no longer exists, and a page under a name that is no longer one of your index
  names. If your site commits its generated glossary pages, commit the renamed
  files.
- **The glossary build stops in three more cases.** A page you wrote, or a symbolic
  link, at a path the generator needs: move or rename it. A symbolic link at
  `glossary/` or at a context folder: replace it with a real folder. An index name
  that is not a plain file name (one path segment, no `/` or `\`, no leading `.`,
  no surrounding whitespace). The build names the path or the value, and writes
  nothing first.
- **Empty Gherkin sources now stop the build.** A site that relied on empty
  sources pruning its pages must set `gherkin.allowEmpty: true`, or pass
  `--allow-empty`, for the build that should delete them.

## What you referenced

Every entry point above is part of the toolkit's published surface:

| What | Published entry point |
|---|---|
| Integration array | `@open-kitty/doc-toolkit/config` |
| Collection schemas + loaders | `@open-kitty/doc-toolkit/schema` |
| Feed / agent-API route factories | `@open-kitty/doc-toolkit/routes` |
| Deck layout + slug helper | `@open-kitty/doc-toolkit/layouts/…`, `@open-kitty/doc-toolkit/deck/…` |
| Brand theme to extend | `@open-kitty/doc-toolkit/themes/…` |
| Docs gates (frontmatter, links, built links, …) | `dockitty-*` binaries, `@open-kitty/doc-toolkit/scripts/…` |

Everything else (`astro.config.mjs`, `src/content.config.ts`, `src/pages/**`,
`src/theme/**`, your `docs/` tree) is a file you own. Nothing reaches into the
toolkit's package internals or a repository-internal toolkit path — which is the
whole point.
