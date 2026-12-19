---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: publish-toolkit-docs-site-01MA6E4S
mission_id: 01MA6E4SJR8S4H57MYV9NX1T1H
generated_at: '2026-12-19T06:29:37.247189+00:00'
analyzer_agent: claude
input_artifacts:
  spec.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/spec.md
    sha256: bd78e82b7e55ddac7911d8be36858c0f1e0456e2ffd9ec7b072c026e8e4bb3d6
  plan.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/plan.md
    sha256: 2e32b2070ec167c90a010895e4faa9b742d7c98087a078b4152e884f40c984ac
  tasks.md:
    path: .worktrees/publish-toolkit-docs-site-01MA6E4S-coord/kitty-specs/publish-toolkit-docs-site-01MA6E4S/tasks.md
    sha256: c5ae2e0e1404b14acedafa2da029dbf441e97a5401e1939d55647842af1c8b0f
  charter:
    path: .kittify/charter/charter.yaml
    sha256: 92e9e079284707d74cdd3581a99487c314195e1a1e4efa1a7445c75af2fcd07f
verdict: ready
issue_counts:
  medium: 3
  low: 6
  critical: 0
  high: 0
  info: 0
findings:
- id: F1
  severity: medium
  category: inconsistency
  summary: Plan says IC-01 (ADR + charter amendment) lands first, but WP02, WP04 and WP06 do not depend on WP01, so code contradicting the current charter line could merge before the amendment.
- id: C1
  severity: medium
  category: charter
  summary: Charter targets WCAG 2.2 AA for the deployed site; no task runs an a11y check on the toolkit docs site (plan notes the gap, no follow-up task).
- id: B1
  severity: medium
  category: ambiguity
  summary: NFR-003 says build-artifact assertions apply to the site; WP06 T026 says 'if it applies, otherwise a subset' - the check set is not pinned.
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
---

## Specification analysis report

This is a self-analysis: the same agent wrote the spec, plan and tasks, so the read is not independent.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | plan.md IC-01 "lands first"; tasks.md WP02/WP04/WP06 deps | Plan sequencing is not reflected in the WP dependencies. | Make WP06 depend on WP01 (the deploy is where the charter line becomes false), or accept merging all lanes together at mission merge. |
| C1 | Charter | MEDIUM | charter "Quality and delivery" (WCAG 2.2 AA); plan Charter Check | No a11y coverage for the newly deployed site. | Add an a11y smoke (one Playwright project against `site/dist`) to WP06, or file a follow-up issue, with the Operator's choice. |
| B1 | Ambiguity | MEDIUM | spec NFR-003; WP06 T026 | The artifact-assertion set for the site is unpinned. | Pin it: links gate + `assert-build-artifacts` core checks (sitemap, llms.txt, api/index.json); list the example-only checks to skip. |
| E1 | Coverage | LOW | WP06 T029 | Task with no spec requirement. | Add an NFR or note it under A4 in the spec. |
| C2 | Charter | LOW | WP03 T012 | ADR immutability. | Already gated on an Operator ruling. |
| U1 | Underspecification | LOW | spec FR-003; WP04 T019 | The exclusion list lives only in the WP. | Acceptable; reviewer checks the list. |
| U2 | Underspecification | LOW | spec FR-005; WP03 T010 | Toolkit behaviour change for adopters. | Changelog fragment + validator docs in WP03. |
| T1 | Terminology | LOW | spec, plan, tasks | Naming drift. | Use "toolkit docs site" (`site/`) consistently in new docs. |
| E2 | Coverage | LOW | WP06 requirement_refs | Nominal mapping of a negative constraint. | None. |

**Coverage summary**: 11/11 FRs, 3/3 NFRs and 5/5 constraints are mapped to WPs. SC-001 to SC-004 are mapped.

**Charter alignment issues**:
- The charter line "repo docs are not deployed" is amended by WP01 (A5, Operator-approved). See F1 for sequencing.
- Accepted-ADR immutability: see C2.
- The a11y target: see C1.

**Unmapped tasks**: T029 (see E1).

**Issue-matrix heads-up**: the artifacts cite #299, #502, #503, #193, #192, #452, #373 and #355, and PR #505. Bare issue references will need issue-matrix rows (or `not-applicable`) before approval.

**Metrics**:
- 18 requirements (11 FR, 3 NFR, 5 C) and 4 SC; 30 tasks in 6 WPs.
- Coverage: 100%.
- 1 ambiguity, 0 duplications, 0 critical issues.

## Next actions

- No CRITICAL or HIGH findings, so implementation may proceed.
- Recommended before implementing: resolve F1 (one dependency edit) and decide C1 (a11y on the toolkit site).
