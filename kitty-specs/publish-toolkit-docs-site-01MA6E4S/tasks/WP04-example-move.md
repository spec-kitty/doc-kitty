---
work_package_id: WP04
title: Move the example to /doc-kitty/example/
dependencies: []
requirement_refs:
- FR-002
- FR-003
- SC-002
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-publish-toolkit-docs-site-01MA6E4S
base_commit: 06136a0caf91dc8b124f0134be9f426d06e40b6d
created_at: '2026-12-19T06:50:08.398281+00:00'
subtasks:
- T016
- T017
- T018
- T019
- T020
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: example/
create_intent:
- src/tests/old-example-links.test.ts
execution_mode: code_change
owned_files:
- example/astro.config.mjs
- playwright.config.ts
- src/tests/example-adopter.test.ts
- src/tests/toc-rail-build-html.test.ts
- src/tests/glossary-build-warning.test.ts
- src/scripts/assert-build-artifacts.mjs
- example/docs/guides/markua-showcase.md
- example/docs/context/evidence-index/index.md
- example/docs/_meta/tom-annex.snapshot.json
- tests/a11y/markua.spec.ts
- src/package.json
- src/tests/old-example-links.test.ts
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP04 - Move the example to /doc-kitty/example/

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP04 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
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

Build and check the example at base `/doc-kitty/example` everywhere, so the PR gate checks what ships (A2). Remove links to the example's old URLs (A3: no redirects). Requirements: FR-002, FR-003, NFR-002. Depends on: none. The `ci.yml` and `deploy.yml` base flags belong to WP06.

## Subtasks

### T016 — Change the base

- In `example/astro.config.mjs`, `BASE` becomes `/doc-kitty/example`.
- Comments that explain the base (lines about 8 to 20) say why: Pages serves one artifact, and the toolkit docs own `/doc-kitty/`.
- Check the `legacyHtmlRedirects` and `redirects.json` handling still prepends `BASE` correctly (ADR-0071). Those are the example's own in-site redirects, which is fine. A3 forbids only redirects from the old `/doc-kitty/` URLs.

### T017 — Gates and tests that read the base

- `playwright.config.ts`: the four `…/doc-kitty/` URLs become `…/doc-kitty/example/`.
- `src/tests/example-adopter.test.ts`, `toc-rail-build-html.test.ts`, `glossary-build-warning.test.ts`: update the base.
- `src/scripts/assert-build-artifacts.mjs`: lines about 270, 1767 and 2722 hard-code `https://open-kitty.github.io/doc-kitty/…` for example routes. Derive them from the built site's base, or update them.
- `tests/a11y/markua.spec.ts:236` and `example/docs/guides/markua-showcase.md:248`: the `macintosh.svg` URL moves under `/doc-kitty/example/`.
- `example/docs/context/evidence-index/index.md` and `_meta/tom-annex.snapshot.json` are generated (`pnpm generate:tom-annex`). Regenerate them; do not hand-edit.

### T018 — Leave the fixtures from older builds alone, and say why

- `mcp/tests/perf/perf-helpers.ts` and `tests/consumption/mcp-package.test.ts` pin the origin baked into the committed MCP corpus fixtures, which come from an older build (re-minting them is #452).
- Change them only if a test fails because of the move.
- Record the decision in the review notes.

### T019 — No link to an old example URL remains

Add `src/tests/old-example-links.test.ts`:
- It lists the example's routes from `example/url-baseline.txt` (base-less paths).
- It searches tracked files with `git ls-files` for `https://open-kitty.github.io/doc-kitty/<route>` where the route is an example route that the toolkit site does not serve.
- It excludes historical records: `kitty-specs/`, `docs/adr/`, `docs/changelog/`, `example/docs/changelog/`, `mcp/tests/corpus/fixtures/`.
- Positive control: run the same scanner over an in-memory string that contains one such link, and assert it is found.
- Fix what the test finds, within this WP's owned files, or note it for the WP that owns the file. WP03 owns `docs/guides/authoring.md`; WP05 owns `consumer-setup.md`.

### T020 — `src/package.json` homepage

`homepage` stays `https://open-kitty.github.io/doc-kitty/`, which is now the toolkit docs and correct. Confirm it, and change nothing unless a test needs to.

## Definition of Done

- `pnpm build` (example) and the example gates pass with `--base /doc-kitty/example`. WP06 changes the CI flags; run them locally with the new base.
- `pnpm test` is green, and so is Playwright on the example projects if available locally.
- `old-example-links.test.ts` is green and non-vacuous.
