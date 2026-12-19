---
work_package_id: WP05
title: Direction, guide and changelog
dependencies:
- WP01
- WP03
requirement_refs:
- FR-009
- SC-003
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
subtasks:
- T022
- T023
- T024
- T025
- T026
history:
- timestamp: '2026-12-19T10:20:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: curator-carla
authoritative_surface: doctrine/README.md
create_intent:
- docs/changelog/unreleased/504-native-skills.md
- src/tests/skills-direction.test.ts
execution_mode: code_change
owned_files:
- AGENTS.md
- README.md
- doctrine/README.md
- docs/guides/consumer-setup.md
- docs/ops/releasing.md
- docs/changelog/unreleased/504-native-skills.md
- src/tests/skills-direction.test.ts
role: implementer
tags: []
tracker_refs:
- '#504'
---

# Work Package Prompt: WP05 - Direction, guide and changelog

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `curator-carla`, or run `spec-kitty agent profile show curator-carla`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Objective

Make the repository state the current direction:
- the skills are retained and ship in the package;
- they complement the convention doctrine that open-packs folds into `writing`;
- they are not retired when open-packs ships.

Tell consumers how to use the skills, document the release step for the tag-pinned links, and add a changelog fragment.

## Context

Read first:
- `spec.md` US5, FR-009 and C-006: this Mission owns the "Hand-off to open-packs" section of `doctrine/README.md`; #505 owns the "Qualifying against the Charter contract" section, which is already merged.
- `plan.md` IC-04 and P-1 to P-3.
- `docs/changelog/unreleased/README.md`, for the fragment format, and `503-kitty-variation-pack-contract.md` as an example.
- `docs/ops/releasing.md` step 1, which lists the places the version appears.

## Subtasks

### T022: `AGENTS.md` and `README.md`

- In `AGENTS.md` "Agent skills": the skills live in `src/skills/`, ship in the package and are installed with `dockitty-skills`. They are based on Common Docs. The convention doctrine is staged in `doctrine/` for open-packs' `writing` pack. The two complement each other: the skills carry toolkit operation, the doctrine states the convention.
- Remove "The skills are retired once open-packs ships it."
- In `README.md`, update the `agents/` row the same way, or replace it with a `src/skills/` row.

### T023: `doctrine/README.md`, "Hand-off to open-packs"

Rewrite only this section. The rest of the file is #505's and is already merged.
- **"Retiring the skills".** Replace it with a "The native skills" bullet. The `agents/` skills became `src/skills/` in the package. They are not retired: they carry toolkit-operation material the doctrine deliberately doesn't state, and the doctrine is provenance for their convention summaries.
- **The "Where the files go" bullet.** Check it against the current `writing`-fold reality, since it still says `packs/kitty-variation/`. If it's stale, correct it to `packs/writing/` as the table at the top of the file already says.
- **The "four procedures recast from the `agents/` skills" line** in "What the directory holds". It is historical provenance. Keep it, and point it at `src/skills/` with the note "convert retired".

### T024: Consumer guide

Add a section, "Using the skills with a coding assistant", to `docs/guides/consumer-setup.md`:
- what the three skills do;
- `pnpm exec dockitty-skills install --harness claude|agents`, plus `check` and `remove`;
- the manual copy alternative;
- no Spec Kitty needed;
- to migrate a docs tree, see `adopting.md`, since there is no convert skill.

Keep it to one new section; the #501 Mission also edits this file (C-004). The section must pass `tests/consumption/scripts/assert-guide-no-internal-paths.mjs`.

### T025: Direction test

`src/tests/skills-direction.test.ts`: the phrases "retired once", "retired in its favour" and "are then retired" don't appear in `agents/README.md`, `AGENTS.md`, `README.md` or `doctrine/README.md`.

Positive control: the same matcher flags a seeded string containing the phrase.

### T026: Changelog and release step

- Fragment `docs/changelog/unreleased/504-native-skills.md`, `section: Added` (or `Changed`, per the README), describing:
  - the shipped skills;
  - the `dockitty-skills` command;
  - convert retired, with migration in `adopting.md`;
  - links pinned to the release tag.
- In `docs/ops/releasing.md` step 1, add the skills' tag-pinned links (`src/skills/*/SKILL.md`, `blob/v<version>/`) to the places the version appears and CI checks (WP02's gate).

## Definition of Done

- `skills-direction.test.ts` passes; its seed fails.
- `assert-guide-no-internal-paths.mjs` passes on the guide.
- `pnpm exec dockitty-validate-frontmatter docs` and `dockitty-check-links docs --strict` pass. Use the repository's own scripts if they differ.
- `doctrine/README.md` changes only inside "Hand-off to open-packs", plus the one provenance line in "What the directory holds".

## Risks and reviewer guidance

- **#501 overlap.** `consumer-setup.md` is also edited by #501. Whichever merges second rebases. Coordinate through the Root Dispatcher, not by editing #501's branch.
- **Don't edit generated files.** `doctrine/kitty-variation/**` is generated and is out of scope (C-002).
