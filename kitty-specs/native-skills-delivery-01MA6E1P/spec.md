# Mission Specification: Native skills delivery

**Mission Branch**: `kitty/mission-native-skills-delivery-01MA6E1P`
**Created**: 2026-12-19
**Status**: Draft
**Input**: Issue #504. The Operator's decision of 2026-12-19 was relayed by the Root Dispatcher of Operation Cloud Kitty. Wayfinder's Native Kitty disposition (`docs/context/architect-disposition-2026-12-16-native-kitty.md`, D1 to D4) is the governing architecture.

> [!IMPORTANT]
> **Sequencing.** Implementation starts only after #503 lands or is settled. #503 edits the same generator (`src/lib/doctrine/kitty-variation.mjs`) and is held by another session. Specify and plan may proceed now.

## Intent Summary

- **Who.** A contributor using a coding assistant in a project that uses Doc Kitty: a consumer, not only this repository's maintainers. Also a Doc Kitty maintainer who keeps the guidance right.
- **Trigger.** The contributor asks their harness to find, write, scaffold or convert documentation in a Kitty Variation `docs/` tree.
- **Outcome.** The harness has a native skill that is:
  - correct for the current convention and toolkit;
  - usable from the consumer's project, with no Spec Kitty, Charter or Mission required;
  - honest about what it leaves to the authoritative source.
- **Invariant.**
  - A native skill never contradicts the `kitty-variation` pack or the validator's vocabulary.
  - Where a skill summarises the pack, it says so and names the pack procedure or styleguide (D4).

## Sense of "skill"

The senses are as decided in Wayfinder #88 (draft; the Architect's answers of 2026-12-19, S1). Content, governed record and native form are semantic concerns that may coexist in one artefact. Provenance is orthogonal.

Doc Kitty's four skills are, against those senses:

- **Content.** Yes: operational guidance an agent uses while doing a documentation task.
- **Native form.** Yes: `SKILL.md` packages.
- **Governed record.** No: no Charter `skill` record exists for them. The Kitty Variation's procedures are a different Charter kind.
- **Provenance.** Today they carry none about themselves: no source, revision or producer. FR-010 adds it.

So they are not "native form + provenance" alone. They are content and native form together, with provenance to be added.

## Domain Language

| Term | Meaning | Avoid |
|---|---|---|
| **native skill** | A `SKILL.md` a harness loads directly. | "agent skill" for pack skills |
| **convention material** | What the Kitty Variation says. Doc Kitty generates it as the staged `kitty-variation` pack (styleguide, procedures, glossary). open-packs folds this content into its `writing` pack; there will be no separate `kitty-variation` pack there (Operator decision, 2026-12-19). | — |
| **toolkit-operation material** | How to operate Doc Kitty's toolkit: `dockitty-*` commands, the agent API, `scenarios.json`, Gherkin includes, draft publication. The pack does not carry it. | "convention" for this |
| **thin skill** | A native skill that keeps the triggers, the consumer command and a minimal example. It names the pack procedure for the rest and says what it leaves out. | "pointer only" |
| **consumer** | A project that installs `@open-kitty/doc-toolkit`. | — |

## Decided (Operator, 2026-12-19)

| Skill | Disposition |
|---|---|
| `doc-kitty-find` | Retain; adapt delivery. Re-baselined after Phase 0: it condenses `docs/guides/` material that consumers can't read while #501 is open. |
| `doc-kitty-write` | Retain; adapt delivery |
| `doc-kitty-scaffold` | Thin; reference the pack procedure and styleguide |
| `doc-kitty-convert` | Retired (Operator, 2026-12-19, plan P-2). Migration guidance stays in `docs/guides/adopting.md` and the convention's convert procedure. |

The "retired once open-packs ships the pack" statements are removed. The drift-wording fix is folded into this Mission.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A consumer's agent finds the right page (Priority: P1)

An agent in a consumer project is asked where something is documented. It uses `doc-kitty-find`. The skill tells it:
- to map the question to a section through the project's section registry;
- to query the agent API or frontmatter;
- that drafts are absent from the agent API.

Every link and command in the skill resolves from the consumer project.

**Why this priority**: It's the skill with the most material that exists nowhere else. It currently reaches no consumer.

**Independent Test**:
1. Install the toolkit into a fixture consumer project.
2. Provision the skills by the planned mechanism.
3. Check that the find skill is present, that every command it names is an installed binary or documented route, and that every link resolves.

**Acceptance Scenarios**:

1. **Given** a consumer project with the toolkit installed, **When** the skills are provisioned, **Then** `doc-kitty-find` is available without cloning doc-kitty.
2. **Given** the provisioned find skill, **When** its commands and links are checked, **Then** none names a path that exists only inside the doc-kitty repository (such as `node src/scripts/…` or `../../docs/…`).

---

### User Story 2 - An agent writes a page the validator accepts (Priority: P1)

An agent uses `doc-kitty-write` to write a page. It follows the skill's writing standards and frontmatter rules. It doesn't hand-edit generated indexes such as the ADR table. The result passes `dockitty-validate-frontmatter`.

**Why this priority**: It's the second skill with independent practice. Its current text tells agents to hand-edit a generated table.

**Independent Test**: Diff the skill's stated rules against the vocabulary and the generated-index list. Check that no rule contradicts them.

**Acceptance Scenarios**:

1. **Given** a project whose ADR index is generated, **When** an agent follows `doc-kitty-write` to add an ADR, **Then** the skill directs it to `dockitty-adr-index`, not to edit `adr/README.md`.
2. **Given** the write skill's `stale_after` guidance, **When** read, **Then** its standing is stated: either normative with a named source in the convention, or advisory.

---

### User Story 3 - The skills cannot drift from the convention (Priority: P2)

A maintainer changes the vocabulary, for example adding a canonical section. The skills either update from the same source, or a test fails until they do.

**Why this priority**: Drift already happened (twelve sections against 13, the fixed index name, the hand-edited ADR table). Without a gate it recurs.

**Independent Test**:
1. Change a canonical value in a test fixture or a temporary edit.
2. Check that the skills' gate fails.
3. Revert the change and check that the gate passes (positive control).

**Acceptance Scenarios**:

1. **Given** the current vocabulary, **When** the gate runs, **Then** it passes.
2. **Given** a vocabulary change the skills don't reflect, **When** the gate runs, **Then** it fails and names the skill and the value.

---

### User Story 4 - Thin skills say what they leave out (Priority: P2)

An agent uses `doc-kitty-scaffold` (`doc-kitty-convert` is retired, plan P-2). The skill gives:
- the trigger;
- the consumer command (`dockitty-scaffold`);
- a minimal frontmatter example;
- a named reference to the pack procedure and styleguide, with a line saying the full rules are there.

**Why this priority**: D4 allows a summary or a reference, but not a silent omission.

**Independent Test**: Read the thin skill. Check that it names its authoritative source and says it is a summary.

**Acceptance Scenarios**:

1. **Given** the thin scaffold skill, **When** read, **Then** it links to the convention by a source a consumer can open without Charter or Spec Kitty, names the Kitty Variation scaffold procedure as provenance, and states that it summarises them.
2. **Given** the thin scaffold skill, **When** used without Spec Kitty or Charter installed, **Then** the agent can still scaffold. The pack reference is published or packaged material, not a Spec Kitty command.

---

### User Story 5 - The stated direction matches the decision (Priority: P3)

A reader of `agents/README.md`, `AGENTS.md` or `doctrine/README.md` learns the current direction:
- the skills are retained or thinned;
- the pack and the skills are complementary;
- the skills are not retired when open-packs ships the pack.

**Independent Test**: grep the direction files for "retired once" / "retired in its favour" / "are then retired". Before the change the grep matches (positive control); after it, it doesn't.

### Edge Cases

- **A consumer renames sections or sets `index_basename: index.md`.** The skills must defer to the registry or the charter, not assume fixed names.
- **A consumer site is not built, so there is no agent API.** The find skill falls back to frontmatter search, as today.
- **A harness that doesn't load `SKILL.md`.** It is out of scope to support, but provisioning must not fail. The plan records which harnesses are targeted.
- **The convention content is folded into open-packs' `writing` pack.** There is no `kitty-variation` pack in open-packs, and procedure or styleguide ids may change in the fold. A skill references the convention by a reference that resolves for a consumer without Spec Kitty: the published convention page, or the generated doctrine files Doc Kitty ships. Any open-packs ids it names are checked against open-packs at implementation time.
- **#503 changes the styleguide shape.** The skills must not depend on the styleguide fields #503 changes (`anti_patterns`, `applies_to_languages`).

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Consumer-reachable skills | As a consumer, I want the Doc Kitty skills discoverable by my harness without cloning doc-kitty, so that my harness can use them. Discoverable means placed in a skill root the harness reads (`.claude/skills/<name>/` or `.agents/skills/<name>/`) by a documented step; presence in `node_modules` is not enough. | High | Open | [build] | no: today the package ships no skills, and the check is a discovery path, not package presence |
| FR-002 | Consumer-correct commands and links | As a consumer's agent, I want every command and link in a skill to resolve from my project, so that following the skill works. | High | Open | [build] | no: the current skills name repo-internal paths |
| FR-003 | Find skill retained | As an agent, I want `doc-kitty-find`'s toolkit-operation material kept and current, so that I can locate pages through the agent API, `scenarios.json` and includes. | High | Open | [ratchet] | yes: paired with FR-007's gate on the same skill text |
| FR-004 | Write skill retained and corrected | As an agent, I want `doc-kitty-write` to keep its writing standards and stop directing hand edits of generated indexes, so that my pages validate. | High | Open | [build] | no: the current text says to edit `adr/README.md` |
| FR-005 | Scaffold skill thinned | As an agent, I want a thin `doc-kitty-scaffold` that names its authoritative source and says it summarises, so that I'm not misled by copied rules. | Medium | Open | [build] | no |
| FR-006 | Convert skill retired | As a maintainer, I want `doc-kitty-convert` removed from the delivered skills, with `agents/README.md` and the consumer guide pointing to `docs/guides/adopting.md`, so that no stale migration skill ships. | Medium | Open | [build] | no: the skill exists today; the check pairs absence with presence of the other three skills on the same tarball listing |
| FR-007 | Drift gate | As a maintainer, I want a test that fails when a skill contradicts the vocabulary (sections, statuses, required fields, index basename, generated indexes) or names a `dockitty-*` command missing from the package's `bin`, or an `/api/*` route the toolkit does not serve, so that drift is caught. | High | Open | [build] | no: a seeded positive control is required for each class (US3) |
| FR-008 | `stale_after` standing | As a maintainer, I want the `stale_after` durations either sourced in the convention or marked advisory, so that agents know their force. | Medium | Open | [build] | no |
| FR-009 | Direction statements corrected | As a reader, I want `agents/README.md`, `AGENTS.md` and `doctrine/README.md` to state the current direction, so that no one retires the skills by mistake. This covers the hand-off to open-packs, which now folds the content into its `writing` pack. | Medium | Open | [build] | no: the grep matches today |
| FR-010 | Provenance | As a maintainer, I want each delivered skill to carry its source and revision (the `generated` stamp or equivalent), so that a consumer copy can be traced. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | No runtime coupling | Using a skill needs no Spec Kitty, Charter service or Mission: every source a delivered skill names resolves without either, and 0 `spec-kitty` commands appear. A pack id may appear only as provenance, beside a link that resolves. | Architecture | High | Open |
| NFR-002 | Proportionate size | Each thin skill has at most 60 lines. Retained skills are no longer than today unless the implementing WP justifies the addition in its review record. | Usability | Medium | Open |
| NFR-003 | Gate cost | The drift gate adds at most 5 s to `pnpm test` on CI. | Performance | Low | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | After #503 | No implementation commit before #503's generator change lands or is settled. Coordinate through the Root Dispatcher. | Process | High | Open |
| C-002 | Pack unchanged in meaning | This Mission doesn't change the pack's content or version. If it must, a new `PACK_RELEASES` patch entry follows the Operator's release rule. | Technical | High | Open |
| C-003 | Mechanism open until planned | The delivery mechanism is chosen in the plan after a profile-loaded adversarial squad, with an opposed lens. Candidates: generate from the doctrine source; ship in the npm package; serve via `doc-kitty-mcp`. | Process | High | Open |
| C-006 | Hand-off section ownership | This Mission owns the "Hand-off to open-packs" section of `doctrine/README.md`, including the "Retiring the skills" bullet. doc-kitty#505 adds a separate section to the same file, so this Mission edits it only after #505 merges. | Process | High | Resolved |
| C-004 | Overlap with #501 | Changes to published guides coordinate with the #501 docs-site Mission through the Root Dispatcher. | Process | Medium | Open |
| C-005 | Outward actions | Every push, comment or PR needs the Operator's confirmation in the session doing it. | Process | High | Open |

### Key Entities

- **Native skill**: name, description (triggers), body, provenance stamp. It is either retained or thin.
- **Authoritative source**: the `kitty-variation` pack (styleguide, procedures, glossary), `docs/context/convention.md`, and `docs/guides/*` once published.
- **Vocabulary**: `src/lib/vocabulary-core.mjs`, the single source the validator enforces.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a fixture consumer project, 100% of the commands and links in the delivered skills resolve, and 0 forbidden repo-internal patterns appear (`node src/`, `../../`, `pnpm generate:`), including in code blocks. A seeded bad link must fail the check — [build] · no-op passable: no
- **SC-002**: 0 statements in the skills contradict the vocabulary, measured by the drift gate — [build] · no-op passable: no (the gate fails on a seeded contradiction)
- **SC-003**: 0 occurrences of "retired once" / "retired in its favour" / "are then retired" for the skills in the direction files (`agents/README.md`, `AGENTS.md`, `README.md`, `doctrine/README.md`) — [build] · no-op passable: no
- **SC-004**: Every thin skill names its authoritative source and says it is a summary — [build] · no-op passable: no

## Assumptions

- No evidence of current consumer use of the skills was found (Phase 0, S-17). The work is sized to match: thin and hand-authored over generated, and an install command only if the Operator wants it.
- `docs/guides/` and `docs/context/convention.md` are not published today (#501). Until they are, skills link to tag-pinned sources on GitHub.

## Open Questions (for the plan)

1. ~~Delivery mechanism (C-003), and which harnesses are targeted.~~ Decided in plan.md: ship in the package, `.claude/skills/` and `.agents/skills/`, with an opt-in install command (P-1).
2. ~~`doc-kitty-convert`: thin pointer or retire.~~ Decided: retire (plan P-2).
3. ~~`stale_after` durations: where they come from.~~ Decided after Phase 0 (S-14): they come from Common Docs specification v1.2 (MIT). The skill states them as advisory, citing that source; Doc Kitty's convention doesn't adopt them in this Mission.
4. **Toolguide.** Should `doc-kitty-find`'s toolkit-operation material also become an Open Packs toolguide? The Front Door research found that gap. It would be a separate contribution to open-packs and is out of scope here unless the Operator decides otherwise.
