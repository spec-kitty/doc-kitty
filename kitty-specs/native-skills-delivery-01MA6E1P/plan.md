# Implementation Plan: Native skills delivery

**Branch**: `kitty/mission-native-skills-delivery-01MA6E1P` (merges into `main`) | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)
**Input**: Mission specification from `kitty-specs/native-skills-delivery-01MA6E1P/spec.md`; Phase 0 in [research.md](./research.md).

## Summary

Doc Kitty's four native skills move into the published package as one hand-authored tree, `src/skills/<name>/SKILL.md`. They use consumer commands (`pnpm exec dockitty-*`) and links that resolve outside this repository. A separate drift gate keeps them in step with the vocabulary, the package's `bin` and the served routes.

The skills change as follows:
- find and write are corrected;
- scaffold becomes thin;
- convert is retired; the README points to `docs/guides/adopting.md` (P-2, decided).

Each delivered skill carries provenance. The "retired once open-packs ships" direction is replaced.

Not in this Mission:
- MCP delivery (rejected);
- generating skill bodies from the pack generator (rejected);
- changing the pack's content (C-002).

## Technical Context

**Language/Version**: Node.js >=22.22.0 (ESM `.mjs` scripts); Markdown for the skills
**Primary Dependencies**: None new. The gate reads `src/lib/vocabulary-core.mjs` and `src/package.json`.
**Storage**: Files in the repository and the npm tarball
**Testing**: Vitest (`src/tests/`), plus the consumption suite (`tests/consumption/`, which uses `npm pack --dry-run`)
**Target Platform**: Consumer projects with `@open-kitty/doc-toolkit` installed; harnesses that read Agent Skills `SKILL.md` from `.claude/skills/` or `.agents/skills/`
**Project Type**: single (the pnpm workspace's toolkit package `src/`)
**Performance Goals**: The drift gate adds at most 5 s to `pnpm test` (NFR-003)
**Constraints**:
- no Spec Kitty or Charter runtime (NFR-001, ADR-0042);
- no change to the generated doctrine (`doctrine/kitty-variation/**`) or `PACK_RELEASES` (C-002). WP05 edits only the hand-off section of `doctrine/README.md` (C-006);
- implementation after #503 (C-001);
- frontmatter limited to `name` and `description` (S-12).

**Scale/Scope**: 3 skills, about 9 KB (the 4 current skills measured about 11 KB, +0.35% of the tarball, in Phase 0); 4 to 5 work packages including the install command

## Charter Check

The charter context (`spec-kitty charter context --action plan`) loads the built-in catalogue default with 38 directives; no project charter selects a template set. The gates that apply:

| Gate | Status |
|---|---|
| DIRECTIVE_053, unit of work | Pass. This is a Mission: it needs a delivery decision, touches the release surface (`files`), and is sequenced with #503. |
| Research before substantial design | Pass. A profile-loaded squad with an opposed lens ran; its findings are checked and dispositioned in `research.md`. |
| `tactic:supply-chain-install-safety` | Pass by design. There is no `postinstall`; any install command is opt-in and doesn't overwrite files it doesn't own (IC-05). |
| `tactic:acceptance-criteria-non-vacuity` | Pass after the Phase 0 amendments: seeded positive controls for FR-007 and SC-001, and a discovery-path check for FR-001. |
| DIRECTIVE_018, doctrine versioning | Not triggered. The pack's content and version are unchanged (C-002). |
| Outward actions need the Operator | Pass. Nothing is pushed or posted without confirmation (C-005). |

No violations, so the Complexity Tracking table is empty.

## Project Structure

### Documentation (this mission)

```
kitty-specs/native-skills-delivery-01MA6E1P/
├── spec.md
├── plan.md            # this file
├── research.md        # discovery + Phase 0 squad
├── research/assessment-2026-12-19.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

There is no `contracts/`: the Mission defines no API (see `meta.json` `contracts: none`).

### Source Code (repository root)

```
src/
├── skills/                         # NEW: the single skill tree, shipped
│   ├── doc-kitty-find/SKILL.md
│   ├── doc-kitty-write/SKILL.md
│   └── doc-kitty-scaffold/SKILL.md  # convert retired (P-2)
├── package.json                    # files += "skills"
└── tests/native-skills.test.ts     # NEW: the drift gate (FR-007)
tests/consumption/scripts/assert-consumer-skills.mjs   # NEW (FR-001, FR-002, SC-001)
agents/README.md                    # becomes a pointer to src/skills/
AGENTS.md, doctrine/README.md       # direction statements (FR-009; C-006)
docs/guides/consumer-setup.md       # "Using the skills with a coding assistant" (coordinate with #501)
```

**Structure decision.** There is one tree, under the package root. `agents/` keeps only a README that points to `src/skills/`, so the generated and hand-written copies can't diverge (S-2).

## Complexity Tracking

None.

## Implementation Concern Map

### IC-01: Ship the skills and prove a consumer can use them

- **Purpose**: Make the skills part of the published package, and prove that they can be placed in a harness skill root and that everything they name resolves there.
- **Relevant requirements**: FR-001, FR-002, SC-001, NFR-002
- **Affected surfaces**:
  - `src/skills/**`;
  - `src/package.json` `files`;
  - `tests/consumption/scripts/assert-consumer-skills.mjs` and its call from `run-consumption-test.mjs`;
  - `docs/guides/consumer-setup.md`: a documented install step (`dockitty-skills`) or manual copy into `.claude/skills/` or `.agents/skills/`. `npx skills sync` is left out until verified (Phase 0: not re-checked first-hand); it's a follow-up.
- **Sequencing/depends-on**: implementation after #503 (C-001). Landing order, per the Root Dispatcher: doc-kitty#505 first, then this Mission and the #501 Mission (`kitty/mission-publish-toolkit-docs-site-01MA6E4S`) rebase onto it. The `consumer-setup.md` change is written after #505 lands and coordinated with #501, which also edits it.
- **Risks**:
  - `consumer-setup.md` is also edited by #505 and by #501 (C-004).
  - #501 publishes `docs/` at `/doc-kitty/` and moves the example to `/doc-kitty/example/` with no redirects. The links' switch target is therefore the `/doc-kitty/` site. Confirmed routes after #501 deploys:
    - `https://open-kitty.github.io/doc-kitty/guides/consumer-setup/`;
    - `https://open-kitty.github.io/doc-kitty/guides/adopting/`.

    Routes follow file paths: don't move or rename those files. Whichever of this Mission and #501 merges second rebases.
  - `assert-guide-no-internal-paths.mjs` already gates guides.
  - Frontmatter stays `name` + `description` only.

### IC-02: Drift gate

- **Purpose**: Make a contradiction between a skill and its sources fail CI. Sources are the vocabulary, `bin`, the served `/api/*` routes and the generated indexes.
- **Relevant requirements**: FR-007, FR-003, SC-002, NFR-003
- **Affected surfaces**: `src/tests/native-skills.test.ts`, which imports `vocabulary-core.mjs` (not `kitty-variation.mjs`) and reads `src/package.json` `bin` and the routes module.
- **Sequencing/depends-on**: IC-01 (the skills' location)
- **Risks**:
  - Vacuity: each class of check needs a seeded contradiction that fails (positive control).
  - Keep drift (a shipped copy edited) apart from staleness (a source changed), following RC9's pattern (S-13).
  - The skill bodies are not generated (S-1, S-3).

### IC-03: Skill content

- **Purpose**: Correct find and write, make scaffold thin, decide convert, and add provenance.
- **Relevant requirements**: FR-003, FR-004, FR-005, FR-006, FR-008, FR-010, NFR-001, SC-004
- **Affected surfaces**: `src/skills/*/SKILL.md`
- **Sequencing/depends-on**: IC-01
- **Risks**:
  - Links point to tag-pinned GitHub sources (`…/blob/v<version>/docs/…`) until #501 publishes; then switch (S-5).
  - Pack ids appear only as provenance.
  - Cite `stale_after` as "Common Docs spec v1.2 (MIT)"; never copy v1.3+ text without CC-BY attribution (S-14).
  - The index basename, sections and ADR index defer to the registry, the charter and `dockitty-adr-index`.

### IC-04: Direction statements

- **Purpose**: Replace "retired once open-packs ships the pack" with the current direction: the skills and the convention material are complementary, and open-packs folds the convention into `writing`. Say "based on Common Docs", not "mirror".
- **Relevant requirements**: FR-009, SC-003
- **Affected surfaces**: `agents/README.md`, `AGENTS.md`, `README.md` (the `agents/` row), `doctrine/README.md`
- **Sequencing/depends-on**: C-006, resolved 2026-12-19, as corrected by the #503 session on the Operator's decision there. This Mission owns the "Hand-off to open-packs" section of `doctrine/README.md`, including the "Retiring the skills" bullet, and rewrites both for the fold into `writing`. doc-kitty#505 adds a separate "Qualifying against the Charter contract" section to the same file. So this edit is made only after #505 merges and this branch rebases onto it.
- **Risks**: An edit before #505 merges would conflict. #505 also reshapes the generator for the `writing` fold and adds a lint policy; re-read both after the rebase.

### IC-05: Install command (P-1, decided: in scope)

- **Purpose**: An opt-in `dockitty-skills install --target <dir> | --harness claude|agents [--check]` that copies the skills, writes a provenance marker, refuses to overwrite files it doesn't own, and supports update and remove.
- **Relevant requirements**: FR-001 (convenience only), FR-010
- **Affected surfaces**: `src/scripts/skills-install.mjs`, `src/package.json` `bin`; covered by `bin-file-mode.test.ts` and `package-runtime-deps.test.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**:
  - This is environment provisioning (D3), a responsibility distinct from adaptation.
  - Never `postinstall`.
  - Included by the Operator's decision of 2026-12-19.

## Operator decisions (2026-12-19, in this session)

- **P-1.** The opt-in install command (IC-05) is **in scope**.
- **P-2.** `doc-kitty-convert` is **retired**. `agents/README.md` and the consumer guide point to `docs/guides/adopting.md` for migrating a docs tree.
- **P-3.** Skills use **tag-pinned GitHub links** until #501 publishes the docs. Switching them is a follow-up.
