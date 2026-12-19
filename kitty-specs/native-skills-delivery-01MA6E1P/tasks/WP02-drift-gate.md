---
work_package_id: WP02
title: Drift gate
dependencies:
- WP01
requirement_refs:
- FR-003
- FR-007
- SC-002
- NFR-003
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-native-skills-delivery-01MA6E1P
base_commit: 6a392a05a44051136f52dd33f0959ed0b2cc6c28
created_at: '2026-12-19T10:21:51.451274+00:00'
subtasks:
- T008
- T009
- T010
- T011
- T012
history:
- timestamp: '2026-12-19T10:20:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: src/tests/native-skills
create_intent:
- src/tests/native-skills.test.ts
- src/tests/fixtures/native-skills/README.md
execution_mode: code_change
owned_files:
- src/tests/native-skills.test.ts
- src/tests/fixtures/native-skills/**
role: implementer
tags: []
tracker_refs:
- '#504'
---

# Work Package Prompt: WP02 - Drift gate

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.
- Also load tactic `acceptance-criteria-non-vacuity`: `spec-kitty charter context --include tactic:acceptance-criteria-non-vacuity`.

## Objective

Write one Vitest file, `src/tests/native-skills.test.ts`. It fails when any `src/skills/*/SKILL.md` contradicts its sources. Every check class has a seeded contradiction that fails, as its positive control.

## Context

Read first:
- `plan.md` IC-02;
- `research.md` S-8, S-9, S-13;
- `data-model.md`, for the invariants;
- `src/tests/doctrine-kitty-variation.test.ts`, the precedent that gates hand-written `convention.md` against the vocabulary: "convention.md states the same convention as the pack".

Import `src/lib/vocabulary-core.mjs`. **Don't** import `src/lib/doctrine/kitty-variation.mjs` (S-1). Read `src/package.json` and `src/lib/served-surfaces.ts` (`SURFACE_ROUTES`; import it, or parse it if it isn't exported).

Structure the checks as pure functions over a skill's text, for example `checkSkill(text, sources) → findings[]`, so that one shared function can run against both:
- the real files;
- small seeded strings in `src/tests/fixtures/native-skills/`.

The real-file run and the seeded run use the same functions, so the positive control can't drift from the real check.

## Subtasks

### T008: Vocabulary values

- Wherever a skill enumerates sections, statuses or required fields (detect backticked lists near those words, or use explicit markers if you add them in agreement with WP01's text), each listed value must be in the vocabulary. A count word ("twelve", "thirteen") must not contradict the vocabulary's size.
- `index.md` may appear only in a sentence that also names `index_basename`.
- Assert that the write skill doesn't instruct editing `adr/README.md` without naming `dockitty-adr-index`.

### T009: Commands

- Every `dockitty-[a-z-]+` token in a skill must be a key of `src/package.json` `bin`.
- Every `pnpm exec <x>` must be a `dockitty-*` bin.

### T010: Routes

- Every `/api/…` path must match a `SURFACE_ROUTES` value, treating `<id>` as matching `[...slug]`.

### T011: Delivery rules

- The forbidden patterns must not appear anywhere in a skill, including code blocks: `node src/`, `../../`, `pnpm generate:`, `spec-kitty `.
- Frontmatter keys must be exactly `name` and `description`, and `name` must equal the directory name.
- Every `github.com/open-kitty/doc-kitty/blob/<ref>/` link must use `<ref>` `v${version}` from `src/package.json` (P-3).
- The skills set must be exactly `doc-kitty-find`, `doc-kitty-scaffold` and `doc-kitty-write`.
- The thin scaffold skill must be at most 60 lines.
- The thin scaffold skill must contain a link to the convention and the word "summarises" (SC-004).
- Every skill must contain a provenance block beginning `Doc Kitty skill, shipped in` (FR-010).
- The write skill's `stale_after` passage must contain "advisory" and "Common Docs specification v1.2" (FR-008).

### T012: Positive controls

For **each check** above (not just each class), add a seeded skill text that violates exactly that rule. Assert that `checkSkill` reports it with the right check id. The seeds are:
- "twelve sections";
- `index.md` without `index_basename`;
- "edit `adr/README.md`" without `dockitty-adr-index`;
- `dockitty-nope`;
- `pnpm exec eslint`, a command not in `bin`;
- `/api/nope.json`;
- `node src/scripts/x.mjs` inside a fenced block;
- `../../docs/x.md`;
- `pnpm generate:doctrine`;
- `spec-kitty next`;
- an extra frontmatter key;
- a `name` that doesn't match its directory;
- a link pinned to the wrong tag;
- a skills set with `doc-kitty-convert` added;
- a 61-line scaffold;
- a scaffold without "summarises";
- a skill without the provenance prefix;
- a write skill whose `stale_after` passage lacks "advisory".

Also assert that the real skills produce zero findings.

Report drift (a shipped copy edited) and staleness (a source changed) as separate messages where they are distinguishable (S-13).

## Definition of Done

- `pnpm --filter @open-kitty/doc-toolkit exec vitest run src/tests/native-skills.test.ts` passes against WP01's skills.
- Each seed fails its own assertion. Show this by temporarily breaking a real skill in a scratch check during development; don't commit the broken file.
- The test adds at most 5 s to the suite (NFR-003). Record the measured time in the commit message.
- The test imports neither `kitty-variation.mjs` nor anything under `doctrine/`.

## Risks and reviewer guidance

- **Blind probes.** An absence check (no forbidden pattern) is meaningful only because the same function flags the seeded presence. The reviewer checks that pairing.
- **Brittle heuristics on prose.** Prefer narrow, explicit token checks over natural-language parsing. Use no hidden markers: the exact phrases are fixed in WP01's prompt ("Doc Kitty skill, shipped in", "summarises", "advisory", "Common Docs specification v1.2"), so WP02 doesn't edit WP01's files.
