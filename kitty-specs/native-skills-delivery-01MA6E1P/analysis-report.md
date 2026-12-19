---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: native-skills-delivery-01MA6E1P
mission_id: 01MA6E1PQH9JVDXEFW8A8GYEPB
generated_at: '2026-12-19T10:08:57.691029+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: .worktrees/native-skills-delivery-01MA6E1P-coord/kitty-specs/native-skills-delivery-01MA6E1P/spec.md
    sha256: 227cf07e30e3d5d722d0290852c92601aaabff6f03bdc9f4bc77c54e3d2fdae2
  plan.md:
    path: .worktrees/native-skills-delivery-01MA6E1P-coord/kitty-specs/native-skills-delivery-01MA6E1P/plan.md
    sha256: 050aaf393703466da4cdf77b96003601d2216d63d7c499caf23b974e00e3896d
  tasks.md:
    path: .worktrees/native-skills-delivery-01MA6E1P-coord/kitty-specs/native-skills-delivery-01MA6E1P/tasks.md
    sha256: 9a582c298603b2a524debbb71cc4c33b52d18211f6bc48fc525249e283e72a13
  charter:
    path: .kittify/charter/charter.yaml
    sha256: 92e9e079284707d74cdd3581a99487c314195e1a1e4efa1a7445c75af2fcd07f
verdict: ready
issue_counts:
  high: 0
  critical: 0
  medium: 5
  low: 8
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: plan.md Technical Context ('no change to doctrine/', C-002) and WP01 ('Don't edit doctrine/') contradict IC-04/WP05, which edit doctrine/README.md; C-002 is about pack content and version only.
- id: I2
  severity: medium
  category: ownership
  summary: "WP05 T023 and its DoD edit the 'What the directory holds' provenance line in doctrine/README.md, outside the 'Hand-off to open-packs' section that C-006 says this Mission owns; WP05 also misstates that the rest of the file is #505's."
- id: A1
  severity: medium
  category: ambiguity
  summary: "stale_after standing: WP01 T003 wording 'Advisory unless the project's charter requires the field' conflates field requirement with duration normativity; FR-008 asks for 'sourced in the convention or advisory'; spec Open Question 3 is still open although plan IC-03 decided it."
- id: V1
  severity: medium
  category: non-vacuity
  summary: "FR-008 and FR-010 are marked 'no-op passable: no', but no WP DoD item or gate check verifies the stale_after standing statement or the provenance line; WP01 DoD would pass with T003's stale_after fix and T006 omitted."
- id: V2
  severity: medium
  category: non-vacuity
  summary: "WP02 T012 seeds one control per class, not per check: the adr/README.md rule (FR-004), index.md/index_basename, exact skill set, 60-line limit, SC-004 'summar'+link, 'spec-kitty ' and non-bin 'pnpm exec' checks have no seeded failing case."
- id: C1
  severity: low
  category: inconsistency
  summary: "Stale convert wording: spec US4 says 'or doc-kitty-convert if kept'; research D-3 says 'pointer or retired'; retirement (P-2) is decided."
- id: C2
  severity: low
  category: inconsistency
  summary: SC-003/US5 phrase set ('retired once', 'retired in its favour') misses doctrine/README.md's 'are then retired', so US5's 'grep matches before' control is false for that file; T025 adds the phrase, the spec does not.
- id: C3
  severity: low
  category: inconsistency
  summary: NFR-002 says retained-skill growth must be justified in the plan; WP01 DoD allows justification in the commit message.
- id: C4
  severity: low
  category: inconsistency
  summary: plan IC-01 puts 'npx skills sync' (unverified) in consumer-setup.md; WP05 T024 omits it. One of them should change.
- id: T1
  severity: low
  category: traceability
  summary: "requirement_refs miss work the WPs do: WP04 T018 implements FR-006's tarball check, and WP05 T024 implements FR-001's 'documented step' and FR-006's guide pointer, but neither WP lists those FRs."
- id: O1
  severity: low
  category: ownership
  summary: WP02 may need markers in the skill text (T008, guidance), but src/skills/** belongs to WP01, which is already done by then. There is no path for WP02 to add them.
- id: V3
  severity: low
  category: non-vacuity
  summary: WP05 DoD has no item for the docs/ops/releasing.md step that keeps the tag-pinned links in step with a version bump, which WP02's gate depends on.
- id: D1
  severity: low
  category: charter
  summary: The delivery-mechanism decision (ship in package, new dockitty-skills bin) is recorded in research.md/plan.md only; the charter records load-bearing decisions as ADRs (DIRECTIVE_003).
---

## Specification Analysis Report

Mission `native-skills-delivery-01MA6E1P`. Inputs: spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md, tasks/WP01–WP05, `.kittify/charter/charter.md`. Analyst: `analyst-annie`. Base checked: the mission branch sits on `origin/main` 4381720, whose tree is identical to doc-kitty#505's head 27c3584 (`git diff 27c3584 4381720` is empty). So tasks.md's "#505 merged" holds, and C-001/C-006 sequencing is met.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | plan.md L33; WP01 L169; plan.md IC-04; WP05 | "No change to `doctrine/`" (C-002) vs WP05 editing `doctrine/README.md` | Reword to "no change to `doctrine/kitty-variation/**` or `PACK_RELEASES`" |
| I2 | Ownership | MEDIUM | spec C-006; WP05 T023, DoD L333, Context L282 | WP05 edits line 23 ("What the directory holds"), outside the owned section; "rest of file is #505's" is wrong (#505 added only "Qualifying against the Charter contract") | Either widen C-006 to name that line or drop the edit; correct the ownership sentence |
| A1 | Ambiguity | MEDIUM | spec FR-008, US2 AC2, Open Question 3; plan IC-03; WP01 T003 | The proposed standing sentence is neither "sourced in the convention" nor plainly "advisory" | Say "Advisory durations, from Common Docs v1.2 (MIT)", and separately that the field itself is optional unless the charter requires it; close Open Question 3 |
| V1 | Non-vacuity | MEDIUM | spec FR-008, FR-010; WP01 DoD; WP02 T011 | No check fails if the stale_after standing or the provenance line is missing | Add WP01 DoD items, and a WP02 check (provenance line present; stale_after paragraph names "advisory" and "v1.2") with seeds |
| V2 | Non-vacuity | MEDIUM | spec FR-007 ("seeded positive control … for each class"); WP02 T008–T012 | The seed list leaves several individual checks unproven, including the FR-004 ADR rule | Require one seed per assertion; list the missing seeds |
| C1 | Inconsistency | LOW | spec US4 L117; research D-3 | Convert still offered as "if kept" | Edit the wording to say convert is retired |
| C2 | Inconsistency | LOW | spec US5, SC-003; doctrine/README.md L115–116 | Phrase set incomplete | Add "are then retired" to SC-003/US5 |
| C3 | Inconsistency | LOW | spec NFR-002; WP01 DoD | Justification location differs | Align on one location |
| C4 | Inconsistency | LOW | plan IC-01; WP05 T024 | `npx skills sync` dropped silently | Decide and align |
| T1 | Traceability | LOW | WP04, WP05 front matter | Missing FR refs | Add FR-006 to WP04; FR-001 and FR-006 to WP05 |
| O1 | Ownership | LOW | WP02 T008, guidance; WP01 owned_files | WP02 can't add markers to the skill text | Settle the markers in WP01, or allow WP02 to make a marker-only edit |
| V3 | Non-vacuity | LOW | WP05 T026, DoD | Release-step edit unchecked | Add a DoD line |
| D1 | Charter | LOW | plan.md; charter "Principles and key decisions" | No ADR for the delivery decision | Consider an ADR, or note why research.md suffices |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 consumer-reachable | Yes | WP03 T013–T016; WP04 T019; WP05 T024 | discovery path proven in WP04 |
| FR-002 consumer-correct commands/links | Yes | WP01; WP02 T009–T011; WP04 T020 | |
| FR-003 find retained | Yes | WP01 T002; WP02 | |
| FR-004 write corrected | Yes | WP01 T003; WP02 T008 | no seed for the ADR check (V2) |
| FR-005 scaffold thin | Yes | WP01 T004; WP02 T011 | |
| FR-006 convert retired | Yes | WP01 T005, T007; WP04 T018; WP05 T024 | refs incomplete (T1) |
| FR-007 drift gate | Yes | WP02 T008–T012 | per-check seeds incomplete (V2) |
| FR-008 stale_after standing | Yes | WP01 T003 | unverified (V1); wording (A1) |
| FR-009 direction statements | Yes | WP01 T007; WP05 T022, T023, T025 | |
| FR-010 provenance | Yes | WP01 T006; WP03 T015 | unverified in skill body (V1) |
| NFR-001 no runtime coupling | Yes | WP01; WP02 T011 | |
| NFR-002 size | Yes | WP01 DoD; WP02 T011 | C3 |
| NFR-003 gate cost | Yes | WP02 DoD | measured and recorded |
| SC-001 | Yes | WP04 T018–T021 | seeded bad link included |
| SC-002 | Yes | WP02 | |
| SC-003 | Yes | WP05 T025 | C2 |
| SC-004 | Yes | WP01 T004; WP02 T011 | |
| C-001 after #503 | Met | — | #505 content is on main |
| C-002 pack unchanged | Yes | WP01, WP05 scope notes | I1 |
| C-003 mechanism | Met | plan, research Phase 0 | |
| C-004 #501 overlap | Yes | WP05 risks | |
| C-005 outward actions | Process | — | no WP needed |
| C-006 hand-off ownership | Partly | WP05 T023 | I2 |

**Charter Alignment Issues:** None at MUST level. D1 is advisory. The "living documentation" rule is met within the Mission, because WP05 documents the new bin.

**Unmapped Tasks:** None. T026 (changelog and release step) maps to process, not to an FR.

**Ownership:** No overlaps between WPs: lane write scopes are disjoint. Gaps: O1. WP04 also touches the fixture lockfile only through `pin-toolkit-integrity.mjs`, which restores it, so that is not a gap.

**Metrics:**

- Total Requirements: 23 (10 FR, 3 NFR, 4 SC, 6 C)
- Total Tasks: 26 subtasks in 5 WPs
- Coverage: 100% of FR/NFR/SC have at least one task
- Ambiguity Count: 1
- Duplication Count: 0
- Critical Issues Count: 0

## Next Actions

There are no critical or high findings, so implementation may proceed. Before or during WP01/WP02, fix V1 and V2 (non-vacuity) and A1 (stale_after wording). Before WP05, fix I1 and I2. Make the fixes by editing spec.md, plan.md and the WP prompts by hand, then re-run `/spec-kitty.analyze`, because edits make this report stale.
