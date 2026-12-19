# Tasks: Native skills delivery

**Mission**: `native-skills-delivery-01MA6E1P` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)
**Base**: `main` after doc-kitty#505 (merged 2026-12-19). The Operator approved starting the Mission run on 2026-12-19.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Move the skills to `src/skills/` (`git mv`) and remove `agents/*/SKILL.md` | WP01 | |
| T002 | Rewrite `doc-kitty-find` for consumers | WP01 | [P] |
| T003 | Rewrite `doc-kitty-write` for consumers; fix the ADR index and `stale_after` | WP01 | [P] |
| T004 | Make `doc-kitty-scaffold` thin | WP01 | [P] |
| T005 | Retire `doc-kitty-convert` | WP01 | |
| T006 | Add a provenance line to every skill | WP01 | |
| T007 | Make `agents/README.md` a pointer to `src/skills/` | WP01 | |
| T008 | Drift gate: vocabulary values | WP02 | |
| T009 | Drift gate: `dockitty-*` commands against `bin` | WP02 | [P] |
| T010 | Drift gate: `/api/*` routes against served surfaces | WP02 | [P] |
| T011 | Drift gate: forbidden repo-internal patterns and frontmatter shape | WP02 | [P] |
| T012 | Seeded positive controls for each check class | WP02 | |
| T013 | Ship `skills` in `src/package.json` `files` | WP03 | |
| T014 | `dockitty-skills` install command: install, `--check`, update, remove | WP03 | |
| T015 | Ownership marker and no-overwrite of files the command doesn't own | WP03 | |
| T016 | Register the `bin`; file mode and runtime-deps tests pass | WP03 | |
| T017 | Install command unit tests | WP03 | |
| T018 | `assert-consumer-skills.mjs`: tarball holds the three skills, not convert | WP04 | |
| T019 | Consumer fixture: install into `.claude/skills/` and `.agents/skills/` via the bin; discovery path holds | WP04 | |
| T020 | Every link and command in the installed copies resolves; seeded bad link fails | WP04 | |
| T021 | Hook into `run-consumption-test.mjs` | WP04 | |
| T022 | Replace the direction statements in `AGENTS.md` and `README.md` | WP05 | [P] |
| T023 | Rewrite the hand-off section of `doctrine/README.md`, including "Retiring the skills" | WP05 | [P] |
| T024 | Consumer guide: "Using the skills with a coding assistant" in `docs/guides/consumer-setup.md` | WP05 | |
| T025 | Direction test: "retired once" absent from the files that state the direction (SC-003) | WP05 | |
| T026 | Changelog fragment, and the release step for the tag-pinned links | WP05 | |
| T027 | ADR-0092: ship native skills in the toolkit | WP05 | |

## WP01: Skills tree and content

**Goal**: One hand-authored skills tree under the package root, with corrected content: find and write retained, scaffold thin, convert retired, provenance on each.
**Priority**: P1 (US1, US2, US4)
**Independent test**:
- `src/skills/` holds exactly `doc-kitty-find`, `doc-kitty-write` and `doc-kitty-scaffold`;
- none of them names `node src/`, `../../` or `pnpm generate:`;
- each has a provenance line.

**Prompt**: [tasks/WP01-skills-tree-and-content.md](./tasks/WP01-skills-tree-and-content.md)

Subtasks:

T001 Move the skills to `src/skills/` (`git mv`) and remove `agents/*/SKILL.md` (WP01)
T002 Rewrite `doc-kitty-find` for consumers (WP01)
T003 Rewrite `doc-kitty-write` for consumers; fix the ADR index and `stale_after` (WP01)
T004 Make `doc-kitty-scaffold` thin (WP01)
T005 Retire `doc-kitty-convert` (WP01)
T006 Add a provenance line to every skill (WP01)
T007 Make `agents/README.md` a pointer to `src/skills/` (WP01)

**Dependencies**: none.
**Risks**: Link pinning, see the WP prompt. Restating vocabulary values the gate (WP02) can't check.

## WP02: Drift gate

**Goal**: CI fails when a skill contradicts the vocabulary, the package's `bin`, the served routes or the delivery rules. Each check class is proven non-vacuous.
**Priority**: P1 (US3)
**Independent test**: `pnpm --filter @open-kitty/doc-toolkit test native-skills` passes. Each seeded contradiction fails its own assertion.
**Prompt**: [tasks/WP02-drift-gate.md](./tasks/WP02-drift-gate.md)

Subtasks:

T008 Drift gate: vocabulary values (WP02)
T009 Drift gate: `dockitty-*` commands against `bin` (WP02)
T010 Drift gate: `/api/*` routes against served surfaces (WP02)
T011 Drift gate: forbidden repo-internal patterns and frontmatter shape (WP02)
T012 Seeded positive controls for each check class (WP02)

**Dependencies**: WP01.

## WP03: Ship the skills and the install command

**Goal**: The npm package ships `skills/`. An opt-in `dockitty-skills` command installs, checks, updates and removes them in a harness skill root, without overwriting files it doesn't own.
**Priority**: P1 (FR-001, IC-05)
**Independent test**: Install into a temporary directory, then `--check`, then remove. A pre-existing foreign `doc-kitty-find/` is refused.
**Prompt**: [tasks/WP03-package-and-install-command.md](./tasks/WP03-package-and-install-command.md)

Subtasks:

T013 Ship `skills` in `src/package.json` `files` (WP03)
T014 `dockitty-skills` install command: install, `--check`, update, remove (WP03)
T015 Ownership marker and no-overwrite of files the command doesn't own (WP03)
T016 Register the `bin`; file mode and runtime-deps tests pass (WP03)
T017 Install command unit tests (WP03)

**Dependencies**: WP01.

## WP04: Consumption proof

**Goal**: Prove, against the real packed tarball in the consumer fixture, that a harness can discover the skills and that everything they name resolves there.
**Priority**: P1 (SC-001)
**Independent test**: The consumption suite fails when a skill is missing from the tarball, or when a seeded bad link is present.
**Prompt**: [tasks/WP04-consumption-proof.md](./tasks/WP04-consumption-proof.md)

Subtasks:

T018 `assert-consumer-skills.mjs`: tarball holds the three skills, not convert (WP04)
T019 Consumer fixture: install into `.claude/skills/` and `.agents/skills/` via the bin; discovery path holds (WP04)
T020 Every link and command in the installed copies resolves; seeded bad link fails (WP04)
T021 Hook into `run-consumption-test.mjs` (WP04)

**Dependencies**: WP03.

## WP05: Direction, guide and changelog

**Goal**: The repository states the current direction. Consumers can read how to use the skills. The change has a changelog fragment.
**Priority**: P2 (US5, FR-009)
**Independent test**: The direction test fails before the edits (positive control) and passes after. The guide passes `assert-guide-no-internal-paths.mjs`.
**Prompt**: [tasks/WP05-direction-guide-changelog.md](./tasks/WP05-direction-guide-changelog.md)

Subtasks:

T022 Replace the direction statements in `AGENTS.md` and `README.md` (WP05)
T023 Rewrite the hand-off section of `doctrine/README.md`, including "Retiring the skills" (WP05)
T024 Consumer guide: "Using the skills with a coding assistant" in `docs/guides/consumer-setup.md` (WP05)
T025 Direction test: "retired once" absent from the files that state the direction (SC-003) (WP05)
T026 Changelog fragment, and the release step for the tag-pinned links (WP05)
T027 ADR-0092: ship native skills in the toolkit (WP05)

**Dependencies**: WP01, WP03.
**Risks**: `consumer-setup.md` is also edited by the #501 Mission. Keep the edit to one new section, and coordinate through the Root Dispatcher. Whichever Mission merges second rebases.

## Dependency graph

```
WP01 ──► WP02
  │
  └────► WP03 ──► WP04
           │
WP01 ──────┴────► WP05
```
