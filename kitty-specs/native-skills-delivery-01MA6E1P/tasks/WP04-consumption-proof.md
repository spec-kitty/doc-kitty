---
work_package_id: WP04
title: Consumption proof
dependencies:
- WP03
requirement_refs:
- FR-001
- FR-002
- FR-006
- SC-001
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-native-skills-delivery-01MA6E1P
base_commit: dd9d0e19d85b4d403cf25642c5e572910e4ed58a
created_at: '2026-12-19T10:31:51.609804+00:00'
subtasks:
- T018
- T019
- T020
- T021
history:
- timestamp: '2026-12-19T10:20:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: tests/consumption/scripts/assert-consumer-skills.mjs
create_intent:
- tests/consumption/scripts/assert-consumer-skills.mjs
execution_mode: code_change
owned_files:
- tests/consumption/scripts/assert-consumer-skills.mjs
- tests/consumption/scripts/run-consumption-test.mjs
role: implementer
tags: []
tracker_refs:
- '#504'
---

# Work Package Prompt: WP04 - Consumption proof

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.
- Also load tactic `acceptance-criteria-non-vacuity`.

## Objective

Prove against the **real packed tarball** in the consumer fixture that the skills can be discovered by a harness, and that everything they name resolves from a consumer project. This is SC-001. Presence in `node_modules` is not enough (S-7).

## Context

Read first:
- `tests/consumption/scripts/run-consumption-test.mjs`, the orchestrator: how it packs, installs into `tests/consumption/consumer-fixture`, and calls the `assert-consumer-*.mjs` scripts;
- one existing assert script, for its shape and exit codes, for example `assert-consumer-surfaces.mjs`;
- `tests/consumption/consumption-gap.test.ts`, which uses `npm pack --dry-run`;
- `plan.md` IC-01 and `spec.md` SC-001.

## Subtasks

### T018: Tarball contents

In `assert-consumer-skills.mjs`:
- `node_modules/@open-kitty/doc-toolkit/skills/` in the fixture holds exactly `doc-kitty-find`, `doc-kitty-write` and `doc-kitty-scaffold`.
- `doc-kitty-convert` is absent. Pair this absence check with the presence of the other three in the same listing.

### T019: Discovery path

- In a temporary copy of the fixture project, or a temporary directory beside it, run the installed bin through the fixture's package manager: `pnpm exec dockitty-skills install --harness claude`, then `--harness agents`.
- Assert that `.claude/skills/doc-kitty-find/SKILL.md` and `.agents/skills/doc-kitty-find/SKILL.md` exist, each with `name: doc-kitty-find` frontmatter. That is the path a harness reads.
- Clean up afterwards; leave the committed fixture unchanged.

### T020: Everything resolves

For each installed `SKILL.md`:
- every `pnpm exec dockitty-*` names a bin present in `node_modules/.bin`;
- every relative link resolves inside the skill directory, and none is expected;
- every `https://github.com/open-kitty/doc-kitty/blob/v<version>/<path>` names a `<path>` that exists in this repository at the working tree, and `<version>` equals the installed package version;
- the forbidden patterns (`node src/`, `../../`, `pnpm generate:`) appear nowhere, including in code blocks.

Positive control: run the same checker over a seeded text with a bad link and a `node src/` command, and assert that it reports both. Keep the seed inline in the script, behind a self-test flag or a function the script calls first.

### T021: Wire it in

- Call `assert-consumer-skills.mjs` from `run-consumption-test.mjs`, after the existing asserts.
- Make a failure exit non-zero with a message that names the skill and the check.

## Definition of Done

- The consumption run passes locally: `pnpm test:consumption`, or the documented command; check `package.json` scripts.
- Temporarily remove `skills` from `files` in a scratch run: the suite fails at T018. Don't commit that change.
- The self-test seed fails as expected.
- The fixture's committed files are unchanged after a run.

## Risks and reviewer guidance

- **Fixture integrity.** `pin-toolkit-integrity.mjs` pins the packed tarball. A changed `files` list changes the integrity. Follow the documented resync if the run requires it, and touch only the `integrity` and `version` lines.
- **Offline.** GitHub URLs are checked against the working tree, not fetched. This keeps CI hermetic. Note that in the script's header.
