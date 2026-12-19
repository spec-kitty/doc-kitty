---
title: CI/CD Pipeline
description: "Efficient, path-scoped CI/CD for doc-kitty: tests, doc sanity checks, and deployment of the toolkit docs site and the example."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Architecture
kind: Reference
authors:
  - human:stijn
tags: [ci, cd, testing, github-actions]
related:
  - plans/roadmap
  - architecture/overview
  - adr/0092-publish-the-toolkit-docs-site
---

# CI/CD Pipeline

For contributors setting up or changing CI. The pipeline detects what a change
touches, then runs only the lanes that change can affect: code checks for code,
documentation checks for docs, a build for deployed content. One aggregate check
gates the merge. The [lane matrix](#lane-matrix) is the core of the design, and a
nightly smoke flow covers the deployed sites. The decisions behind it are in
[ADR-0007](../adr/0007-ci-cd-path-scoped-lanes.md), and
[ADR-0092](../adr/0092-publish-the-toolkit-docs-site.md) makes `docs/` deployed
content.

## Problem

doc-kitty must ship with a working CI/CD pipeline that runs unit and integration
tests, documentation sanity checks, and deployment of two sites: the toolkit's
own docs (`docs/`, built by `site/`) and the example. It must be
efficient: a documentation-only change must not trigger code checks, and a
code-only change must not trigger the documentation build. This is a primary
concern, independent of the feature design.

## Constraints & goals

- **Path-efficient.** Each change runs only the lanes it can affect. No wasted
  builds, no false "required check" waits.
- **Single required status.** One aggregate check gates merges, so a skipped lane
  does not block the merge the way a required-but-skipped check otherwise would.
- **Fail fast, fail cheap.** Doc problems caught by a build-free validator before
  any Astro build.
- **Deploy only what changed.** The sites redeploy only when their content, the
  toolkit or the build actually changes.
- **Grows with features.** New suites (a11y, glossary/terminology, deck rendering)
  slot into existing lanes without re-architecting.

## Change-surface map

The repo is a pnpm workspace with distinct change surfaces. Every path belongs to
exactly one group (first match wins, top to bottom):

| Group | Paths | Meaning |
|---|---|---|
| `workflows` | `.github/workflows/**` | CI logic itself changed → run **everything** (can't trust selective skips). |
| `code` | `src/**`, `example/src/**`, `example/*.{ts,mjs,js,json}` (astro/config), `site/src/**`, `site/*.{ts,mjs,js,json}` (the toolkit docs site's config), root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig*.json`, `vitest.config.*` | Toolkit or site code / build config. |
| `example_content` | `example/docs/**`, `example/public/**` | The **deployed** example site's content/assets. |
| `repo_docs` | `docs/**`, root `CHANGELOG.md` | The **deployed** toolkit docs site's content ([ADR-0092](../adr/0092-publish-the-toolkit-docs-site.md)). |
| `repo_meta` | `agents/**`, other root `*.md` (README, AGENTS) | Repository documentation that is **not** deployed. |
| `ignored` | `research/**`, `**/*.excalidraw`, editor cruft | No CI. |

Key distinction: **`example_content` and `repo_docs` are deployed; `repo_meta` is
not.** That drives the efficiency split: deployed content must prove its own site
still builds, and the rest needs only pass sanity checks. Each deployed group
builds only its own site, so a toolkit-docs change does not build the example and
an example-content change does not build the toolkit site.

Until [ADR-0092](../adr/0092-publish-the-toolkit-docs-site.md), `repo_docs` was not
deployed. The `repo_meta` split and the `build-site` lane implement that ADR; the
group names in `.github/filters.yml` are the source of truth once it lands.

## Lane matrix

Which lanes run for which change group (∪ = union when a PR touches several
groups):

| Lane | `code` | `example_content` | `repo_docs` | `repo_meta` | `workflows` |
|---|:--:|:--:|:--:|:--:|:--:|
| **code-quality** (typecheck, lint, unit tests) | yes | no | no | no | yes |
| **doc-sanity** (frontmatter, links, md-lint) | yes¹ | yes | yes | yes | yes |
| **build-example** (integration: build + assert artifacts) | yes | yes² | no | no | yes |
| **build-site** (toolkit docs site: build, link gate, generic artifacts) | yes | no | yes² | no | yes |
| **site-a11y** (axe smoke on the toolkit site, after build-site) | yes | no | yes | no | yes |
| **deploy** (Pages, `main` only, both sites) | yes | yes | yes | no³ | yes |
| **plantuml-allowlist** (real service in allowlist mode) | yes⁴ | no | no | no | yes⁴ |

¹ Code changes run doc-sanity because a schema or validator change can invalidate
existing docs. It is build-free and cheap.
² Deployed content must prove it still builds, to catch invalid frontmatter or
broken links that would break the live site.
³ A change to non-deployed `repo_meta` does not redeploy.
⁴ `plantuml-allowlist` is path-scoped like `code-quality`: it runs when code or
workflow paths change (the `run_code_quality` signal) and skips otherwise, so a
docs-only PR does not pull the PlantUML image. It starts a digest-pinned
PlantUML service in allowlist mode and runs the include check against it, which
proves the documented opt-in works against the real service
([ADR-0074](../adr/0074-plantuml-external-include-opt-in.md)).

This satisfies the requirement directly:

- **Toolkit-docs PR** (only `repo_docs`): `doc-sanity` + `build-site`. No tsc, no
  vitest, no example build.
- **Repository-docs PR** (only `repo_meta`): `doc-sanity` only. No build.
- **Deployed-content PR** (`example_content`): `doc-sanity` + `build-example`, but
  **no** `code-quality`.
- **Code-only PR** (`code`): `code-quality` + `build-example` + `build-site` +
  `doc-sanity` (the last as a cheap safety net), but nothing doc-authoring-specific.

## Job DAG

```mermaid
flowchart TD
  DC[detect-changes<br/>path-filter → booleans]
  DC -->|code or workflows| CQ[code-quality<br/>tsc · lint · vitest]
  DC -->|code/docs/content or workflows| DS[doc-sanity<br/>frontmatter · links · md-lint]
  DC -->|code/content or workflows| BE[build-example<br/>astro build + assert artifacts]
  DC -->|code/repo docs or workflows| BS[build-site<br/>toolkit docs build + gates]
  BS --> SA[site-a11y<br/>axe smoke on the toolkit site]
  CQ --> OK[ci-ok<br/>required check]
  BS --> OK
  SA --> OK
  DS --> OK
  BE --> OK
  DC -->|code or workflows| PA[plantuml-allowlist<br/>real service · allowlist mode]
  BE --> A11[a11y<br/>axe + diagram e2e on the built site]
  BE -.-> PDF[pdf, advisory<br/>print · gate · determinism]
  A11 --> OK
  PA --> OK
  OK -.->|push to main, if code/content/repo docs| DEP[deploy-pages]
```

- **`detect-changes`** uses a path-filter action (e.g. `dorny/paths-filter`) to
  emit the group booleans once.
- Each lane is gated by `if:` on those booleans.
- **`ci-ok`** `needs: [detect-changes, code-quality, doc-sanity, build-example, a11y, build-site, site-a11y, plantuml-allowlist]` with
  `if: always()`, and fails only if any need's result is `failure`/`cancelled`
  (a `skipped` need is fine). This is the **single required check** in branch
  protection — skips never block.
- **`deploy-pages`** is a separate `on: push: branches: [main]` workflow, itself
  path-filtered to `code`/`example_content`/`repo_docs`/`workflows`.
- **`pdf`** (advisory, [ADR-0081](../adr/0081-print-and-pdf-output-from-built-html-via-chromium.md))
  runs whenever `build-example` runs. It prints the example's PDFs from the
  drafts-off dist that `build-example` uploads, in the pinned Playwright
  container, then runs the PDF gate and the determinism check. It is not in
  `ci-ok`'s `needs` and not in `REQUIRED_LANES`, so a red run never blocks a
  merge. It joins `ci-ok` once the maintainers agree it has been green for long
  enough.

## Test taxonomy

- **Unit** (`vitest`, toolkit only): metadata helpers, schema validation, pure
  route-handler logic. Fast, no build. Already scaffolded in `src/tests/`.
- **Integration** (build-based): `astro build` the example, then assert the
  produced `dist/`:
  - `sitemap*.xml`, `rss.xml`, `llms.txt` exist;
  - `/api/index.json` is valid JSON with the expected shape/count;
  - README-as-index routing resolved (a section `README.md` rendered at its
    directory route);
  - a known page rendered with its metadata-derived chrome.
  A small Node assertion script over `dist/` suffices at first; graduate to
  Playwright when interactive components (lightbox, term tooltips, decks) land.
- **E2E / a11y** (deferred, own lane or nightly): Playwright + axe against the
  built site — nav, search, diagram lightbox, glossary tooltips, deck rendering.
  Aligns with the docs-accessibility doctrine; introduced with M2 components.

## Doc sanity checks

Build-free, ordered cheap→thorough:

1. **Frontmatter validation** — `validate-frontmatter.mjs` over `docs/` **and**
   `example/docs/`: required fields, `doc_status` enum, `kind` enum,
   `type`-by-path, bounded `description` length.
2. **Link & reference integrity** — internal `.md`/route links resolve; `related`
   refs resolve (fail on dangling), mirroring the client's build-fail guarantee.
3. **Markdown lint** — `markdownlint-cli2` with a shared config (headings,
   list style, no bare URLs). **In from day one.**
4. **Prose stylecheck** — **Vale** (a syntax-aware prose linter; lints prose,
   skips code/frontmatter). Start with a small style encoding the plain-language /
   accessibility styleguide (word swaps, banned hedges, sentence-case headings,
   meaningful link text, no emoji), gated on `error` severity. **In now** (basic
   ruleset), expanded over time.
5. *(Later)* **Terminology guard** — a custom Vale style enforcing the glossary's
   canonical terms, once the glossary feature lands; **freshness SLA** as a
   scheduled, non-blocking report (not a PR gate).

## Deployment

- Trigger: `push` to `main` only, path-filtered to
  `code`/`example_content`/`repo_docs`/`workflows`.
- Build both sites with drafts off, each with the build definition its PR lane
  uses: the toolkit docs site (`site/`, base `/doc-kitty`) and the example (base
  `/doc-kitty/example`).
- Assemble one Pages artifact: the toolkit site at the root, the example under
  `example/`. The assembly fails if the toolkit site emits an `example/` route.
  Old example URLs are not redirected
  ([ADR-0092](../adr/0092-publish-the-toolkit-docs-site.md)).
- Print the PDFs into `dist/pdf/` with `dockitty-pdf` and gate them, before the
  upload (ADR-0081), for each site at its own base. A failed print fails the
  deploy, so no published page links a missing PDF.
- A merge that touched only `repo_meta` does not redeploy.
- **No per-PR preview deploys** (decided) — Pages deploys on mainline only. PRs
  may upload `dist/` as a downloadable artifact if a preview is ever wanted.

## Nightly smoke / post-deploy monitoring

A scheduled flow that exercises the **live deployed site** — the checks that only
make sense against the real, published artifact (external link rot, rendered-DOM
a11y/SEO, cross-page click-through). Separate from PR CI; it **reports**, it does
not gate merges.

### Trigger & the "deployed since last run" gate

- `on: schedule` (nightly cron) + `workflow_dispatch` (manual).
- **Gate — run only if the docsite has deployed since the previous smoke run.**
  1. Query the current live deployment SHA via the GitHub Deployments API
     (`gh api repos/:owner/:repo/deployments?environment=github-pages` → newest →
     `sha`).
  2. Compare against the SHA recorded by the last smoke run, persisted in a durable
     marker. Preferred: a lightweight git ref (e.g. tag `smoke/last-run` or a
     one-line file on an orphan `smoke-state` branch) — survives indefinitely.
     Simpler fallback: `actions/cache` (can be evicted, but eviction just causes
     one extra run — a safe failure mode).
  3. If the deployed SHA **equals** the last-smoked SHA → exit early (no-op, cheap).
     Otherwise run the suite, then update the marker to the deployed SHA.
- This keeps the (heavier) browser-based suite from burning minutes on nights with
  no new deploy.

### Suite (against the deployed URLs)

The suite runs against both published sites: the toolkit docs at the site root
and the example at `/doc-kitty/example/`, each with its sitemap.

**Playwright is deferred to M2** — so the nightly starts browser-light (tools that
bring their own headless Chrome) and gains the click-through / visual / deep-a11y
suite once components exist.

| Phase | Check | Tool (candidate) | What it catches |
|---|---|---|---|
| **M0** | **Broken links** | `lychee` (fast, internal + external; no browser) | Dead internal routes and rotted external links — only visible against the live site. |
| **M0** | **SEO + a11y + perf + best-practices** | Lighthouse CI (`lhci` / `treosh/lighthouse-ci-action`), own Chrome, score thresholds | Meta/canonical/robots/structured-data + Core Web Vitals + a11y (axe subset). |
| **M0** | **Rendering integrity** ("broken style", partial) | Lighthouse **best-practices** audits | Browser **console errors** and **failed asset/network requests** (Lighthouse reports both). |
| **M2** | **Click-through** | Playwright | Key routes load (200, no console errors, elements present): home, each section index, a leaf page, glossary, a deck. |
| **M2** | **Deep accessibility** | `@axe-core/playwright` over the sitemap | Full WCAG sweep on the rendered DOM (beyond Lighthouse's subset). |
| **M2** | **Visual regression** ("broken style", full) | Playwright screenshot baselines | Layout/style breakage a DOM check misses. Deferred until the theme/components stabilize (baselines are noisy before then). |

So the **M0 nightly = `lychee` + Lighthouse CI** — links, SEO, a subset of a11y,
and console-error/failed-request rendering checks, all without Playwright.

### Reporting

- Write a GitHub **Step Summary**; upload artifacts (Lighthouse HTML, axe JSON,
  link-check report, Playwright traces/screenshots).
- On failure, **open/update a tracking Issue** (a nightly needs a durable signal,
  not just a red run buried in history). Non-blocking by nature — nothing to gate.

## Efficiency mechanisms

- One `detect-changes` job + conditional lanes (not many path-triggered
  workflows) → clean skips, one required check.
- `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`.
- pnpm store + Node cache; install deps only in lanes that need them.
- `vitest` scoped to the toolkit; each build scoped to its own site.
- *(Future, if the graph grows)* Turborepo/Nx task caching. Not warranted at the
  current size; plain pnpm plus path filters is enough.

## Open questions

1. **Smoke-run marker persistence.** A git ref (`smoke/last-run` tag or orphan
   branch) or `actions/cache` for the "deployed since last run" gate. A git ref is
   durable; cache eviction only causes a harmless extra run. Leaning git ref.
2. **Where unit tests live.** Toolkit-only unit tests, with the example covered by
   the build-integration lane. Leaning toolkit-only unit, example via integration.
3. **Fork PRs and secrets.** Test and build lanes need no secrets, so they must
   pass on fork PRs. Deploy and the nightly's Deployments-API call use
   `GITHUB_TOKEN` and run only on the base repo.

## Acceptance criteria (draft)

- A PR touching only `docs/**` runs `doc-sanity` and `build-site`; `code-quality`
  and `build-example` show as skipped, and `ci-ok` passes.
- A PR touching only `agents/**` or `README.md` runs **only** `doc-sanity`.
- A PR touching only `src/**` runs `code-quality` + `build-example` +
  `build-site` (+ cheap `doc-sanity`), not doc-authoring-specific work.
- A PR touching only `example/docs/**` runs `doc-sanity` + `build-example`, not
  `code-quality`.
- `ci-ok` is the sole required check and is green when the applicable lanes pass.
- Merging a `repo_meta`-only change to `main` does not redeploy Pages; merging a
  `code`/`example_content`/`repo_docs` change does.
- The integration lane fails if any expected build artifact (sitemap/rss/llms/api)
  is missing or malformed.
