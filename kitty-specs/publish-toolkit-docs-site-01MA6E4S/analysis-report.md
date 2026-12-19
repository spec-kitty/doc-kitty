---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: publish-toolkit-docs-site-01MA6E4S
mission_id: 01MA6E4SJR8S4H57MYV9NX1T1H
generated_at: '2026-12-19T06:31:37.874856+00:00'
analyzer_agent: claude
input_artifacts:
  spec.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/spec.md
    sha256: c9f181f34ebb78589a8b6074bb9c4df19d5e514f56e6fc7ae106e07c2db10652
  plan.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/plan.md
    sha256: 2e32b2070ec167c90a010895e4faa9b742d7c98087a078b4152e884f40c984ac
  tasks.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/tasks.md
    sha256: b2546fe7bd2aa8c791c4410c318b0eaac1fe374abe9ecfb905b83264b9e9426a
  charter:
    path: .kittify/charter/charter.yaml
    sha256: 92e9e079284707d74cdd3581a99487c314195e1a1e4efa1a7445c75af2fcd07f
verdict: ready
issue_counts:
  critical: 0
  high: 0
  low: 7
  medium: 0
  info: 0
findings:
- id: E1
  severity: low
  category: coverage
  summary: WP06 T029 (nightly smoke of both sites, decision A4) has no spec requirement.
- id: C2
  severity: low
  category: charter
  summary: 'Charter: accepted ADRs immutable. WP03 T012 may edit links in 4 accepted ADRs; handled by an Operator ruling before editing.'
- id: U1
  severity: low
  category: underspecification
  summary: "'Historical records' excluded from the old-example-link check are defined only in WP04 T019, not in spec FR-003."
- id: U2
  severity: low
  category: underspecification
  summary: FR-005's new validator rule changes behaviour for adopters' trees; spec frames it as repo-internal. WP03 notes the changelog/docs duty.
- id: T1
  severity: low
  category: inconsistency
  summary: "Naming drift: 'toolkit docs site', 'Doc Kitty's own site', 'site/' used interchangeably."
- id: E2
  severity: low
  category: coverage
  summary: C-002 (no Front Door dependency) is mapped to WP06 nominally; it is a negative constraint with no task.
- id: O1
  severity: low
  category: inconsistency
  summary: WP06 T026/T031 make planned out-of-map edits to WP04-owned files (assert-build-artifacts.mjs, playwright.config.ts); safe because WP06 depends on WP04, rationale required.
---

## Specification analysis report (re-run after remediation)

This is a self-analysis: the same agent wrote the spec, plan and tasks.

The Operator chose to fix all three medium findings of the first run. This report checks the result.

- **F1, fixed.** WP06 depends on WP01, WP02 and WP04, and lanes were recomputed by finalize-tasks.
- **C1, fixed.** NFR-004 and WP06 T031 add an axe smoke of the toolkit site, with a positive control.
- **B1, fixed.** NFR-003 pins the site gate set, and WP06 T026 lists the checks that run and the example-only checks that are skipped.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| E1 | Coverage | LOW | WP06 T029 | Task with no spec requirement (Operator decision A4). | Optional NFR. |
| C2 | Charter | LOW | WP03 T012 | ADR immutability. | Gated on an Operator ruling. |
| U1 | Underspecification | LOW | spec FR-003; WP04 T019 | The exclusion list lives only in the WP. | Reviewer checks the list. |
| U2 | Underspecification | LOW | spec FR-005; WP03 T010 | Toolkit behaviour change for adopters. | Changelog fragment and validator docs in WP03. |
| T1 | Terminology | LOW | spec, plan, tasks | Naming drift. | Use "toolkit docs site" in new docs. |
| E2 | Coverage | LOW | WP06 refs | Nominal mapping of a negative constraint. | None. |
| O1 | Ownership | LOW | WP06 T026, T031 | Planned out-of-map edits to WP04's files. | A one-line rationale per edit; sequenced after WP04. |

**Coverage summary**: 11/11 FRs, 4/4 NFRs, 5/5 constraints and 4/4 SCs are mapped.

**Charter alignment issues**:
- The charter line on deployed repo docs is amended in WP01, which now precedes WP06.
- The WCAG 2.2 AA target is covered by NFR-004.
- ADR immutability: see C2.

**Unmapped tasks**: T029 (see E1).

**Issue-matrix heads-up**: the artifacts cite #299, #502, #503, #193, #192, #452, #373 and #355, and PR #505. Bare issue references need issue-matrix rows (or `not-applicable`) before approval.

**Metrics**:
- 20 requirements (11 FR, 4 NFR, 5 C) and 4 SC; 31 tasks in 6 WPs.
- Coverage: 100%.
- 0 ambiguities, 0 duplications, 0 critical issues.

## Next actions

- Ready for implementation. Start with WP01, WP02 and WP04 in parallel.
- Every WP rebases onto doc-kitty#505 once it lands.
