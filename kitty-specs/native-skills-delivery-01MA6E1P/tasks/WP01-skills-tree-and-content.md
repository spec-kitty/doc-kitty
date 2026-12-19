---
work_package_id: WP01
title: Skills tree and content
dependencies: []
requirement_refs:
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-008
- FR-010
- NFR-001
- NFR-002
- SC-004
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-native-skills-delivery-01MA6E1P
base_commit: fc77072df00f341d7e0fec55fce74120ad44fc84
created_at: '2026-12-19T10:12:10.300811+00:00'
subtasks:
- T001
- T002
- T003
- T004
- T005
- T006
- T007
history:
- timestamp: '2026-12-19T10:20:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: curator-carla
authoritative_surface: src/skills/
create_intent:
- src/skills/doc-kitty-find/SKILL.md
- src/skills/doc-kitty-write/SKILL.md
- src/skills/doc-kitty-scaffold/SKILL.md
execution_mode: code_change
owned_files:
- src/skills/**
- agents/**
role: implementer
tags: []
tracker_refs:
- '#504'
---

# Work Package Prompt: WP01 - Skills tree and content

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `curator-carla`, or run `spec-kitty agent profile show curator-carla`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Objective

Move Doc Kitty's native skills into the package root as one hand-authored tree, `src/skills/<name>/SKILL.md`. Correct them for consumers:
- find and write are retained;
- scaffold is thin;
- convert is retired;
- each skill carries provenance.

Afterwards no copy remains under `agents/` except a README that points here.

## Context

Read these first:
- `spec.md`: the "Sense of skill", "Decided" and Assumptions sections; FR-002 to FR-006, FR-008 and FR-010; NFR-001 and NFR-002.
- `plan.md`: IC-03, and the Operator decisions P-2 and P-3.
- `research.md`: the Phase 0 dispositions S-4, S-5, S-6, S-12 and S-14.
- `data-model.md`.
- The current skills, under `agents/doc-kitty-*/SKILL.md`.
- The convention: `docs/context/convention.md`; `src/lib/vocabulary-core.mjs`, the single source of values.
- The procedures in `doctrine/kitty-variation/procedures/`, which are provenance only.

Rules that apply to every skill:
- **Frontmatter.** `name` and `description` only (Agent Skills fields; one file serves `.claude/skills/` and `.agents/skills/`). `name` equals the directory name.
- **Commands.** Consumer form only: `pnpm exec dockitty-<bin>`. Never `node src/scripts/…`, `../../…` or `pnpm generate:*`. Every bin named must exist in `src/package.json` `bin`.
- **Links.** Absolute GitHub links pinned to the release tag:
  `https://github.com/open-kitty/doc-kitty/blob/v<version>/docs/...`, where `<version>` is `src/package.json` `version` at the time of writing (P-3). WP02's gate enforces the match, and WP05 adds the update to the release steps.
  - When #501 publishes the site, the links move to `https://open-kitty.github.io/doc-kitty/...`. That is a follow-up, not this WP.
- **No Spec Kitty, Charter or MCP requirement.** The MCP server may be named as an optional route (a D2 pointer). Pack procedure ids (`kitty-variation-*`, now in open-packs' `writing` pack) appear only as provenance, beside a link that resolves.
- **Don't restate vocabulary values** you can avoid. Where a skill lists them (sections, statuses, required fields), they must equal `vocabulary-core.mjs` exports: `SECTION_TYPE` keys, `STATUSES`, `CANONICAL_REQUIRED`, `DEFAULT_INDEX_BASENAME`. Prefer "the project's section registry (`docs/_meta/sections.yaml` or `charter.yaml` `sections`)" over a fixed list.

## Subtasks

### T001: Move the tree

- `git mv agents/doc-kitty-find src/skills/doc-kitty-find`, and the same for `write` and `scaffold`.
- Confirm `src/skills/` didn't exist before.
- Don't copy: history must follow the move.

### T002: `doc-kitty-find` (retained)

Keep its toolkit-operation material, and update it:
- the agent index (`/api/index.json`, `/api/pages/<id>.json`);
- `/api/scenarios.json`;
- `::gherkin` includes and `includes`;
- the behaviour section and `@dk:` tags;
- draft exclusion and `DK_PUBLISH_DRAFTS`.

Rules:
- Every `/api/*` path must be in `SURFACE_ROUTES` in `src/lib/served-surfaces.ts`.
- Map questions to sections through the registry, not "the twelve-section model".
- The README-as-index rule respects `index_basename`.
- Add an optional note: `@spec-kitty/doc-kitty-mcp` can serve the same corpus where installed. It's optional; never say it's required.

### T003: `doc-kitty-write` (retained)

Keep the writing standards:
- tense;
- Mermaid diagrams;
- tables;
- numbered steps;
- no invented URLs or credentials.

Fix these:
- **Step 5.** Don't hand-edit `adr/README.md` where it's generated. Run `pnpm exec dockitty-adr-index` (ADR-0032). A section index that's generated is not edited.
- **`stale_after`.** State its standing (FR-008) with this wording, which WP02 checks: "Suggested durations, advisory: Doc Kitty's convention doesn't set them. They follow Common Docs specification v1.2 (MIT): `security/*` and `configuration/*` `updated` + 6 months; `architecture/*`, `context/*` and `integrations/*` + 12 months." Whether the field itself is required is a separate matter, set by the project's charter (`required_fields`). Copy no text from Common Docs v1.3 or later (CC-BY-4.0).
- **Validation.** `pnpm exec dockitty-validate-frontmatter docs` and `pnpm exec dockitty-check-links docs --strict`.
- **`when_status`.** Keep it, and `verified` never set by an agent.

### T004: `doc-kitty-scaffold` (thin, at most 60 lines)

It contains:
- the trigger description;
- `pnpm exec dockitty-scaffold docs [--sections …]`, which applies the twists itself;
- the stub frontmatter example, with the quoted `at` timestamp;
- "point `AGENTS.md`/`CLAUDE.md` at `docs/README.md`";
- validate;
- a closing "Summary" line that names the full rules as the convention (link) and the `kitty-variation` styleguide plus `kitty-variation-scaffold` procedure (provenance, in open-packs' `writing`), and says this skill summarises them.

Remove:
- the copied twist rules;
- "all twelve".

### T005: Retire `doc-kitty-convert`

- `git rm -r agents/doc-kitty-convert`. Nothing is created under `src/skills/` for it.
- Migration guidance stays in `docs/guides/adopting.md`. WP05's guide and the T007 README point there.

### T006: Provenance (FR-010)

Each skill ends with a short provenance block in the body, not frontmatter. It must begin with the exact prefix `Doc Kitty skill, shipped in` (WP02 checks it). For example:

> Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v<version> (`src/skills/<name>/SKILL.md`, open-kitty/doc-kitty). Based on Common Docs v1.2 (MIT).

The block says where the full rules live.

### T007: `agents/README.md`

- Rewrite it as a short pointer: the skills live in `src/skills/` and ship in the package; how a consumer installs them is in the consumer guide (WP05).
- Remove "mirror the upstream" and say "based on Common Docs" (S-15).
- Remove the "retired once open-packs ships" status paragraph.
- Delete the now-empty skill directories.

## Definition of Done

- `src/skills/` has exactly three skill directories. Each `SKILL.md` has only `name` and `description` in its frontmatter.
- `grep -rnE 'node src/|\.\./\.\./|pnpm generate:' src/skills` prints nothing.
- Every `dockitty-*` named is in `src/package.json` `bin`, and every `/api/*` is in `SURFACE_ROUTES`. Check this by hand; WP02 automates it.
- Scaffold has at most 60 lines, and find and write are no longer than today unless justified in this WP's review record (NFR-002).
- Each skill has the provenance block (prefix `Doc Kitty skill, shipped in`). The write skill's `stale_after` text contains "advisory" and "Common Docs specification v1.2". The scaffold skill contains "summarises". The gate (WP02) checks these exact phrases; no hidden markers are used.
- `agents/` holds only `README.md`.
- No `spec-kitty` command appears in any skill.

## Risks and reviewer guidance

- **Reviewers:** read each skill as a consumer would. Is every instruction executable in a project that installed only the package?
- **Link pinning.** Tag links name a tag that doesn't exist until release. That is accepted (P-3), and WP05 documents it in the release steps.
- **Scope.** Don't edit the generated doctrine, `doctrine/kitty-variation/**` (C-002). `doctrine/README.md` belongs to WP05.
