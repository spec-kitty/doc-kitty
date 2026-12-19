---
work_package_id: WP06
title: CI and deploy for both sites
dependencies:
- WP02
- WP04
requirement_refs:
- FR-008
- FR-009
- NFR-001
- SC-001
- C-003
- C-002
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
subtasks:
- T025
- T026
- T027
- T028
- T029
- T030
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: .github/
create_intent:
- .github/scripts/assemble-pages.mjs
- src/tests/assemble-pages.test.ts
execution_mode: code_change
owned_files:
- .github/filters.yml
- .github/scripts/derive-change-groups.mjs
- .github/scripts/assemble-pages.mjs
- .github/workflows/ci.yml
- .github/workflows/deploy.yml
- .github/workflows/nightly.yml
- src/tests/draft-publication-workflows.test.ts
- src/tests/plantuml-workflow-services.test.ts
- .github/scripts/derive-change-groups.test.mjs
- .github/scripts/ci-ok-decision.mjs
- .github/scripts/ci-ok-decision.test.mjs
- src/tests/assemble-pages.test.ts
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP06 - CI and deploy for both sites

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP06 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
- **Before implementing, rebase on doc-kitty#505** (#503) once it has landed. The Root Dispatcher coordinates it, and it also edits `docs/guides/consumer-setup.md` and `docs/ops/releasing.md`.
- **Outward actions** (push, PR, comment, deploy, settings) need the Operator's confirmation in session (C-003).

## Shared context

- Spec: `kitty-specs/publish-toolkit-docs-site-01MA6E4S/spec.md`. Plan: `plan.md` (decisions A1 to A5). Evidence: `research.md`, `research/spike-astro.config.mjs`, `research/spike-broken-links.txt`.
- House rules (AGENTS.md and the charter):
  - Add an ADR file, never its index row: `docs/adr/README.md` is generated.
  - Add a changelog fragment under `docs/changelog/unreleased/`, never edit `CHANGELOG.md`.
  - Sentence-case headings, one idea per sentence, no puffery.
  - A behaviour change updates its docs in the same change.
- Non-vacuity (tactic `acceptance-criteria-non-vacuity`): every new refusal or absence check gets a positive control on the same fixture.

## Objective

- A `docs/**` change builds the toolkit site before merge.
- `main` publishes both sites in one Pages artifact.
- The nightly smoke checks both (A4).

Requirements: FR-008, FR-009, NFR-001, NFR-002, NFR-003. Depends on: WP02 (the site and its build action) and WP04 (the example base).

## Subtasks

### T025 — Classifier

- In `.github/filters.yml`, add `CHANGELOG.md` to the groups that build the site. It is rendered on the site.
- `repo_docs` then means "the toolkit site's content" for lane purposes. `agents/**` and other root `*.md` stay sanity-only. If that needs its own group (for example `site_content` vs `repo_meta`), update `derive-change-groups.mjs` and its precedence.
- Its test (`.github/scripts/derive-change-groups.test.mjs`; `ci-ok-decision.mjs` and its test if `build-site` changes the aggregate):
  - a `docs/**`-only diff → doc-sanity and build-site, no code-quality, no build-example;
  - an `agents/**`-only diff → doc-sanity only.

### T026 — CI lane

- In `ci.yml`, add a `build-site` job using `./.github/actions/build-site`.
- It runs when `repo_docs`, `code` or `workflows` changed. Code changes can break the site build, as with the example.
- It builds with drafts on and drafts off, then runs `assert-build-artifacts` (if it applies to the site; otherwise a site-appropriate subset) and `assert-no-broken-links site/dist-… --base /doc-kitty`.
- Wire it into `ci-ok`.
- Update the example's three `--base /doc-kitty` flags (lines about 357, 555 and 559) to `/doc-kitty/example`.

### T027 — Assembly

Add `.github/scripts/assemble-pages.mjs <site-dist> <example-dist> <out>`:
- it copies `site/dist` to `<out>/` and `example/dist` to `<out>/example/`;
- it **fails** if `site/dist` already contains `example/`.

Test it in `src/tests/assemble-pages.test.ts`:
- a collision fails;
- the same fixture without the collision passes (positive control).

### T028 — Deploy

`deploy.yml`:
- The gate also runs on `repo_docs` (and `CHANGELOG.md`).
- Build both sites with `DK_PUBLISH_DRAFTS: 'off'`. Keep the pinned comment about drafts; `draft-publication-workflows.test.ts` checks it.
- The beoe cache key also hashes `docs/**`.
- Print the PDFs per site:
  - the example with `--dist example/dist --base /doc-kitty/example`;
  - the site with `--dist site/dist --base /doc-kitty`.
- Assemble with T027, then upload one artifact.
- The report job wording stays accurate.
- Update `plantuml-workflow-services.test.ts` if the new job carries the PlantUML service. Its digest must equal the others.

### T029 — Nightly (A4)

`nightly.yml` checks the root (the toolkit docs) and `…/doc-kitty/example/`, with both sitemaps, in lychee and Lighthouse. The deploy-change gate is unchanged.

### T030 — Prove it

- `pnpm test` covers the workflow tests and the new tests.
- `actionlint`, if available.
- A local dry run: build both sites, assemble, and spot-check that `out/index.html` is the toolkit hub, that `out/example/index.html` is the example hub, and that `out/guides/consumer-setup/index.html` exists.

## Definition of Done

- The workflow tests are green.
- The assembly is collision-safe.
- A `docs/**`-only PR runs no code-quality job (NFR-001).

**Merging to `main` deploys. That needs the Operator's confirmation (C-003).**
