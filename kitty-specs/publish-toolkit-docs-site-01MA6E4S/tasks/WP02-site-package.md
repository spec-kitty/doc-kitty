---
work_package_id: WP02
title: Toolkit docs site package (site/)
dependencies: []
requirement_refs:
- FR-001
- FR-011
- NFR-002
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-publish-toolkit-docs-site-01MA6E4S
base_commit: f669adad71988e2f64857b03fedeb4bed6c9eb79
created_at: '2026-12-19T06:36:57.267862+00:00'
subtasks:
- T005
- T006
- T007
- T008
- T009
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: site/
create_intent:
- site/package.json
- site/astro.config.mjs
- site/src/content.config.ts
- .github/actions/build-site/action.yml
execution_mode: code_change
owned_files:
- site/**
- pnpm-workspace.yaml
- pnpm-lock.yaml
- package.json
- .github/actions/build-site/**
- example/src/changelog-loader.ts
- example/src/content.config.ts
- src/lib/repo-changelog/**
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP02 - Toolkit docs site package (site/)

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP02 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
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

Add a `site/` workspace package that builds `docs/` with the toolkit at base `/doc-kitty`, with one build definition the PR gate and deploy share. Requirements: FR-001, FR-011, NFR-002. Depends on: none.

## Subtasks

### T005 — Scaffold `site/`

- Add `site/package.json` (name `site`, private) with `build`, `dev`, `preview`. Its dependencies mirror `example/package.json`: the toolkit as `workspace:*`, astro, starlight.
- Add `"site"` to `pnpm-workspace.yaml`, then run `pnpm install` to update `pnpm-lock.yaml`. Add no new external dependencies.
- Root `package.json`:
  - add `build:site` (`pnpm --filter site build`);
  - add `assert:site-links` (`node src/scripts/assert-no-broken-links.mjs site/dist --base /doc-kitty --site https://open-kitty.github.io --no-external-images`);
  - add `site/dist` and `site/.astro` to `clean`.

### T006 — `site/astro.config.mjs`

Start from `research/spike-astro.config.mjs` and `example/astro.config.mjs`.
- `site: 'https://open-kitty.github.io'`, `base: '/doc-kitty'`, title `DocKitty`.
- `repository: { provider: 'github', repo: 'open-kitty/doc-kitty', branch: 'main', siteDir: '.' }`: edit links must point at `docs/…` at the repository root. Check what `siteDir` means in `src/lib/config.ts`, and that an edit link resolves to `blob/main/docs/<page>.md`.
- Settings: `diagrams: true`, `markua: true`, `githubAlerts: true`, `indexBasename: ['README','index']`, `exclude: ['changelog/unreleased']` (ADR-0070), `pdf: { site: true }`.
- Point the toolkit at `../docs` **through the toolkit's supported option**, not a symlink. Find it in `src/lib/config.ts` (`docsDir`) and in `docKittyDocsLoader({ base })`. If the toolkit cannot read a docs root outside the package, stop and report rather than adding a symlink.

### T007 — Content config and changelog

- `site/src/content.config.ts` holds the `docs`, `bibliography` and `tools` collections, as in the example.
- Render the repository `CHANGELOG.md` at `changelog/releases`, with unreleased fragments, as the example does (#192).
  - **Share the loader rather than copy it.** Move `example/src/changelog-loader.ts` to a module both import, for example `src/lib/repo-changelog/`, exported from the toolkit only if adopters need it. Otherwise keep it internal and import it by relative path.
  - Keep the example's behaviour byte-identical, so `assert:changelog` still passes on the example.
- `docs/changelog/` already has its own hub (`README.md`). Make sure `changelog/releases` does not collide with an existing page.

### T008 — Composite build action

Add `.github/actions/build-site/action.yml`, mirroring `build-example`: corepack, Node and the pnpm cache, a frozen install, Chromium for build-render, then `pnpm build:site`. It is a pure build: no assertions and no checkout. WP06 wires it.

### T009 — Measure

- Build with `DK_PUBLISH_DRAFTS=on` and `off`. Record the page count and the failures in the WP review notes.
- Fixing `docs/` content is WP03. The drafts-off build failing on content is expected here, as long as the cause is content.
- If a PlantUML server is available locally, run once with `DK_DIAGRAM_BUILD_RENDER=on` (see `deploy.yml`). Otherwise record it as not verified.

## Definition of Done

- `pnpm build:site` with drafts on exits 0 and gives about 227 pages; `index.html` is `docs/README.md`.
- The example build and `pnpm test` are unchanged and green.
- There is no symlink, and no second copy of the changelog loader.
