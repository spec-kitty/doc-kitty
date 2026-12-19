---
work_package_id: WP05
title: One install guide
dependencies:
- WP04
requirement_refs:
- FR-004
- SC-003
- C-005
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-publish-toolkit-docs-site-01MA6E4S
base_commit: 07dd3830bbc8f71d0c18f733d43a94358f42efdd
created_at: '2026-12-19T10:10:13.220563+00:00'
subtasks:
- T021
- T022
- T023
- T024
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: example/docs/guides/
create_intent: []
execution_mode: code_change
owned_files:
- example/docs/guides/install.md
- example/docs/guides/getting-started.md
- example/docs/guides/README.md
- example/docs/README.md
- example/url-baseline.txt
- src/tests/install-guide.test.ts
- src/tests/route-shaping.test.ts
- docs/guides/consumer-setup.md
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP05 - One install guide

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `implementer-ivan`, or run `spec-kitty agent profile show implementer-ivan`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP05 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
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

Make `docs/guides/consumer-setup.md` the only install guide. Delete the example's `install.md` (no redirect, A3), point the example's links at the toolkit guide, and pin the guide with a test that fails when it drifts. Requirements: FR-004. Depends on: WP04, for the example's base and the cross-site link.

**Coordination:** the native-skills Mission (`kitty/mission-native-skills-delivery-01MA6E1P`) and doc-kitty#505 also edit `consumer-setup.md`. Rebase onto whichever has landed. Tell the Root Dispatcher before you change the file, and keep your edits to what the test needs.

## Subtasks

### T021 — Delete the duplicate

- Remove `example/docs/guides/install.md`.
- Remove its row from `example/url-baseline.txt`, so the redirect-coverage gate no longer expects it. Explain in the commit that A3 drops it on purpose.
- Update `src/tests/route-shaping.test.ts` if it lists the page.

### T022 — Point the example at the toolkit guide

- `example/docs/guides/getting-started.md`, `example/docs/guides/README.md` and `example/docs/README.md` currently link `/guides/install/`. Point them at `https://open-kitty.github.io/doc-kitty/guides/consumer-setup/`. This is a sibling site on the shared origin; the link gate accepts it since `0c81994`.
- While editing `example/docs/README.md`, fix its `spec-kitty/doc-kitty` links (#502), since they are on this page.

### T023 — Retarget `install-guide.test.ts`

- Today it pins `example/docs/guides/install.md` and the getting-started link. Make it pin `docs/guides/consumer-setup.md` instead:
  - the current release;
  - the Node floor and peer ranges against the toolkit's `package.json`;
  - the GitHub Packages registry setup;
  - agreement with the consumption-test fixture.
- Keep the existing `SETUP` assertions (about line 98) and merge them, so no assertion is lost.
- Getting started must link the toolkit guide.
- `consumer-setup.md:45` links the old example install URL. Remove that sentence or reword it: the guide is now the install guide.
- Non-vacuity: for each pinned fact, show the test goes red when the guide is mutated (for example, change the release number), and record it in the review notes.

### T024 — Prove it

- `pnpm test` is green.
- `grep -rn "guides/install" example docs src` finds no live reference, apart from historical records.
- The example build and its link gate pass.

## Definition of Done

Exactly one install guide exists, the test pins it non-vacuously, and the example links it.
