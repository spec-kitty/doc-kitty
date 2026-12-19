# Implementation Plan: Publish the toolkit's own docs site

**Branch**: `kitty/mission-publish-toolkit-docs-site-01MA6E4S` (merges into `main`) | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/publish-toolkit-docs-site-01MA6E4S/spec.md`

## Summary

Build `docs/` as Doc Kitty's own documentation site at `https://open-kitty.github.io/doc-kitty/` and move the example to `/doc-kitty/example/`. Both ship in one Pages artifact.

- A new workspace package `site/` builds `docs/` with the toolkit, the same way `example/` builds its own tree.
- CI builds the site on `docs/**` changes, and deploy publishes both sites.
- A new ADR amends ADR-0007: `docs/` becomes deployed content, and the path-scoped lanes stay.
- `docs/guides/consumer-setup.md` becomes the only install guide.
- Old example URLs are not redirected. Links to them are updated or removed.

## Technical Context

**Language/Version**: TypeScript/JavaScript (ESM), Node `>=22.22.0`, pnpm 11.
**Primary Dependencies**: Astro 7 and Starlight through `@open-kitty/doc-toolkit` (workspace `src/`). There are no new dependencies.
**Storage**: N/A (static output).
**Testing**: Vitest (`src/tests`), the toolkit gates (`assert-build-artifacts`, `assert-no-broken-links`, `assert-pdf-*`, `check-redirect-coverage`), Playwright (`playwright.config.ts`) and the CI lanes.
**Target Platform**: GitHub Pages, one artifact for the repository.
**Project Type**: pnpm workspace. It gains a fourth package, `site/`.
**Performance Goals**:
- A `docs/**`-only PR builds only the toolkit site, with 0 code-quality jobs (NFR-001).
- In the spike, the site build took about 13 s for 227 pages without build-render.
**Constraints**:
- One build definition per site, shared by the PR gate and deploy (NFR-002).
- Drafts are off on deploy.
- No blanket GitHub-link rewrite (C-001).
- Outward actions need the Operator's confirmation (C-003).
**Scale/Scope**:
- About 230 pages in `docs/`.
- About 10 places that assume the example's base `/doc-kitty`: `example/astro.config.mjs`, `playwright.config.ts` (4), `ci.yml` (3), `deploy.yml` (1) and 3 tests.

### Engineering alignment (Operator, 2026-12-19)

- **Where the site lives:** a new `site/` workspace package (A1).
- **The example's base:** `/doc-kitty/example` everywhere, in its config, gates, Playwright and tests, so the PR gate builds what ships (A2).
- **Old example URLs:** no redirects. Links to them are updated or removed (A3).
- **Nightly smoke:** it checks both sites, the root (toolkit docs) and `/doc-kitty/example/` with its sitemap (Operator, 2026-12-19) (A4).
- **Charter:** this Mission amends the charter line "repo docs are not deployed so they run sanity only" to match the new ADR. The Operator reviews it before merge (Operator, 2026-12-19) (A5).

## Charter Check

- **Path-scoped CI, one `ci-ok`.** Kept. The site lane is path-scoped and aggregates into `ci-ok`.
- **"repo docs are not deployed so they run sanity only"** (charter, Quality and delivery). **Conflict.** The charter restates ADR-0007's description, and this mission changes it.
  - Resolution: the new ADR (IC-01) amends it.
  - The charter text gets the matching one-line update in IC-01 (A5). The Operator reviews it before merge.
- **Amend via ADR; ADRs are immutable.** ADR-0007 is not edited. A new ADR amends it, and the design doc changes with it.
- **Doc-sanity, with the build failing on a dangling `related`.** Kept. FR-005 moves the draft case earlier, into `validate:docs`.
- **Accessibility target WCAG 2.2 AA.** The a11y Playwright projects run on the example. Extending a11y to the toolkit site is not required by the spec. *Gap noted.* It is left to review whether it becomes a follow-up issue.
- **Documentation policy: living docs, house style.** Every behaviour change updates its docs in the same change, and new pages carry the full frontmatter.

Gate result: PASS. The charter-text amendment is in scope (IC-01, A5).

## Project Structure

### Documentation (this mission)

```
kitty-specs/publish-toolkit-docs-site-01MA6E4S/
├── spec.md
├── research.md            # discovery plus the planning decisions
├── research/              # spike config and broken-link list
├── plan.md                # this file
├── quickstart.md          # how to build and check both sites locally
└── checklists/requirements.md
```

### Source Code (repository root)

```
site/                      # NEW workspace package: the toolkit docs site
├── package.json           # name "site", scripts build/dev/preview
├── astro.config.mjs       # base /doc-kitty, docsDir ../docs, exclude changelog/unreleased, drafts per env
└── src/content.config.ts  # docs + bibliography + tools collections; repo CHANGELOG rendered at changelog/releases
docs/                      # content fixes: drafts in related, links out of docs/, sections.yaml (#299), new ADR
example/                   # base /doc-kitty/example; install.md removed; links to the toolkit guide
.github/filters.yml        # repo_docs → builds the site; CHANGELOG.md counts as site content
.github/workflows/ci.yml   # build-site lane in ci-ok; example base flags updated
.github/workflows/deploy.yml # builds both sites, assembles one artifact (example under example/)
.github/actions/build-site/ # NEW composite, the one build definition for site/ (mirrors build-example)
playwright.config.ts       # example URLs under /doc-kitty/example/
src/tests/…                # install-guide retarget; base updates; collision and old-link checks
pnpm-workspace.yaml        # adds "site"
package.json               # build:site, validate:site-links scripts
```

**Structure Decision**: `site/` mirrors `example/` (A1). How the toolkit locates a docs tree outside the package root (`../docs`) is confirmed in IC-02. The spike used a symlink. Whichever way the package does it is the one the toolkit supports for adopters (ADR-0003 `base`, `docsDir`). A symlink is not used if the toolkit offers a direct path.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| A fourth workspace package (`site/`) | The toolkit site needs its own Astro project, base and content config. | An Astro config at the repository root mixes site config with workspace tooling (Operator chose `site/`). |
| Two builds in one deploy artifact | Pages serves one artifact per repository. | Separate repositories or Pages sites would move the example out of this repository. That is out of scope. |

## Implementation Concern Map

### IC-01 — Decision record

- **Purpose**: Record that `docs/` is deployed content, the URL layout, the link policy and the unredirected move of the example, without editing ADR-0007.
- **Relevant requirements**: FR-010, C-004
- **Affected surfaces**:
  - new `docs/adr/0092-*.md` (next free id; 0086 is a gap, so check `validate:adr-ids`);
  - `docs/adr/README.md` (generated index);
  - `docs/architecture/ci-cd-pipeline.md` (change-surface map, lane matrix, "not deployed (yet)");
  - `docs/ops/ci-cd.md`;
  - the charter line on deployed repo docs (`.kittify/charter/`; regenerate through `spec-kitty charter` if `charter.md` is generated);
  - a changelog fragment under `docs/changelog/unreleased/`.
- **Sequencing/depends-on**: none. It lands first so the later concerns cite it.
- **Risks**: The Operator reviews the charter line before merge (A5).

### IC-02 — Toolkit docs site package

- **Purpose**: Build `docs/` at `/doc-kitty/` with one build definition.
- **Relevant requirements**: FR-001, FR-011, NFR-002
- **Affected surfaces**:
  - `site/**` (new);
  - `pnpm-workspace.yaml`;
  - `pnpm-lock.yaml`;
  - root `package.json` scripts;
  - `.github/actions/build-site/` (new composite, mirroring `build-example`);
  - the changelog loader, reused from `example/src/changelog-loader.ts`. Where it is shared it moves into the toolkit or a shared module, not a copy.
- **Sequencing/depends-on**: none.
- **Risks**:
  - Diagram build-render (PlantUML service, Chromium) over `docs/` has not been exercised. The spike ran without it.
  - The beoe cache key in deploy hashes only `example/docs/**`, so it must include `docs/**`.

### IC-03 — Make docs/ publishable

- **Purpose**: Make the drafts-off build pass, the link gate pass and the section registry match the tree.
- **Relevant requirements**: FR-005, FR-006, FR-007, C-001
- **Affected surfaces**:
  - published pages whose `related` names a draft;
  - the 37 links in [research/spike-broken-links.txt](research/spike-broken-links.txt). Source citations point at the repository; `CHANGELOG.md` points at the rendered `changelog/releases`; links to `example/` point at the published example;
  - `docs/_meta/sections.yaml` (#299);
  - `src/scripts/validate-frontmatter.mjs`, with a new check that a non-draft page's `related` must not name a draft, and its test (a positive control on the same fixture);
  - `docs/guides/mcp-server-quickstart.md` clone URL (#502 item, on a page now published).
- **Sequencing/depends-on**: IC-02, to build and measure.
- **Risks**:
  - The new validator check also runs on `example/docs` and on adopters' trees. Behaviour change: changelog fragment and docs.
  - Overlap with #503 or the native-skills mission in `docs/` goes through the Root Dispatcher (C-005).

### IC-04 — Move the example to /doc-kitty/example/

- **Purpose**: Serve the example under its new base with every gate checking that base, and remove links to its old URLs.
- **Relevant requirements**: FR-002, FR-003, NFR-002
- **Affected surfaces**:
  - `example/astro.config.mjs` (`BASE`);
  - `playwright.config.ts`;
  - `.github/workflows/ci.yml` (`--base` flags);
  - `deploy.yml` PDF `--base`;
  - `src/tests/example-adopter.test.ts`, `toc-rail-build-html.test.ts`, `glossary-build-warning.test.ts`;
  - `example/url-baseline.txt` handling in `check-redirect-coverage` (confirm it is base-less);
  - tracked links to `https://open-kitty.github.io/doc-kitty/<example route>` (README, docs, mcp, example), except historical records;
  - a check (test or script) with a positive control that finds such links.
- **Sequencing/depends-on**: IC-06 for the deploy wiring. It can be built in parallel with IC-02 and IC-03.
- **Risks**:
  - The MCP corpus fixture (`mcp/tests/corpus/fixtures/example/api`) holds absolute URLs from an older build. Re-minting it is #452 and stays out of scope unless a test reads the base.
  - The organisation site's deep links into the example are not in this repository. This is recorded for the Root Dispatcher.

### IC-05 — One install guide

- **Purpose**: Keep a single install guide that tests pin.
- **Relevant requirements**: FR-004
- **Affected surfaces**:
  - delete `example/docs/guides/install.md`;
  - `example/docs/guides/getting-started.md`, `example/docs/README.md`, `example/docs/guides/README.md` and any page linking `guides/install` point at `/doc-kitty/guides/consumer-setup/`;
  - `src/tests/install-guide.test.ts` pins `docs/guides/consumer-setup.md`: release, peers, registry setup and fixture agreement;
  - `src/tests/route-shaping.test.ts` if it lists the page;
  - `example/url-baseline.txt` drops the route.
- **Sequencing/depends-on**: IC-04, because the link target is the root site.
- **Risks**:
  - The example's cross-site link to the toolkit site is base-relative to a sibling site. The link gate's sibling-site rule (`0c81994`) must accept it.
  - The install test's assertions must keep failing when the guide drifts. Show this with a mutation (non-vacuity).

### IC-06 — CI and deploy

- **Purpose**: Build the site on docs changes before merge, and publish both sites together.
- **Relevant requirements**: FR-008, FR-009, NFR-001, NFR-003
- **Affected surfaces**:
  - `.github/filters.yml`: `repo_docs` drives the site build; `CHANGELOG.md` counts as site content; `agents/**` and other root `*.md` stay sanity-only;
  - `.github/scripts/derive-change-groups.mjs`;
  - `.github/workflows/ci.yml`: a `build-site` lane with drafts on and drafts off, then the artifact and link gates, wired into `ci-ok`;
  - `.github/workflows/deploy.yml`: the gate includes `repo_docs`; build both sites with drafts off; assemble `site/dist` with `example/dist` under `example/`; PDFs for both; upload one artifact;
  - `.github/workflows/nightly.yml`: smoke both the root and `/doc-kitty/example/` (A4);
  - workflow tests (`draft-publication-workflows.test.ts`, `plantuml-workflow-services.test.ts` and similar).
- **Sequencing/depends-on**: IC-02, IC-04.
- **Risks**:
  - Workflow changes force every lane (`workflows` group). The lane matrix in the design doc (IC-01) must match the filters.
  - The two builds collide on artifact paths only if `site/dist` emits an `example/` route. A gate fails the assembly on such a collision.
  - Deploying is outward. Merging to `main` publishes, and needs the Operator's confirmation.

## Verification (per concern)

- **IC-02, IC-03**:
  - `pnpm --filter site build` with `DK_PUBLISH_DRAFTS=off` exits 0;
  - `assert-no-broken-links site/dist --base /doc-kitty …` reports 0;
  - `pnpm validate:docs` stays green and fails on a planted related-to-draft;
  - the build log has no `dk-sections` warning.
- **IC-04, IC-05**:
  - `pnpm build` (example) plus the example gates, with `--base /doc-kitty/example`;
  - `pnpm test`;
  - Playwright on the example projects.
- **IC-06**:
  - the workflow tests pass;
  - a classifier unit check: a `docs/**`-only diff gives `repo_docs` → doc-sanity + build-site and no code-quality;
  - a local dry run of the deploy assembly script on both dists.
- **End to end, after merge, with Operator confirmation**:
  - `/doc-kitty/` is the toolkit hub;
  - `/doc-kitty/guides/consumer-setup/` returns 200;
  - `/doc-kitty/example/` is the example hub.
