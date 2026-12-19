---
affected_files: []
cycle_number: 1
mission_slug: native-skills-delivery-01MA6E1P
reproduction_command:
reviewed_at: '2026-12-19T10:37:34Z'
reviewer_agent: reviewer-renata
wp_id: WP05
---

# WP05 review, cycle 1 (reviewer-renata): changes requested

Verified: 4 commits unsigned (%G? = N); doctrine/README.md diff confined to "Hand-off to open-packs" and accurate (origin/main 4381720 has no PACK_RELEASES, pack.yaml, pack_id or depends_on; kitty-variation.mjs says Doc Kitty stages no pack.yaml/manifest/version; layout dirs match); consumer-setup.md adds exactly one section, flags match `skills-install.mjs --help`, `assert-guide-no-internal-paths.mjs` passes; ADR-0092 matches research.md/plan.md P-1..P-3; ADR index `--check` and `--check-ids` clean, regeneration stable (0089-0091 were missing on main too; 0040 date follows its `updated`); skills-direction.test.ts passes 5/5 and the matcher flags base AGENTS.md ("retired once") and doctrine/README.md ("are then retired"), so it is non-vacuous; `changelog.mjs --check` OK; SC-003 holds.

**Issue 1 (MEDIUM, blocking)**: `docs/ops/releasing.md` step 1 lists only the `blob/v<version>/` links. The WP02 drift gate (`src/tests/native-skills.test.ts`, check `provenance-version`) also pins the provenance line in each `src/skills/*/SKILL.md` ("shipped in `@open-kitty/doc-toolkit` v<version>"). A release following step 1 as written fails CI. Fix: add the provenance line to the places step 1 says to update.

**Issue 2 (LOW)**: `docs/changelog/unreleased/504-native-skills.md`, third bullet: retiring `doc-kitty-convert` is a removal, filed under `section: Added`. Fix: move it to its own fragment (e.g. `504-convert-skill-retired.md`, `section: Removed`).

**Issue 3 (LOW)**: ADR-0092 Context says the squad "chose the package"; research.md records that the researcher would accept generation once #503 landed. Fix: note that dissent under the generation alternative.

Notes for the record (no action in WP05):
- `doctrine/README.md` "What the directory holds", "four procedures recast from the agents/ skills": accurate history; candidate for that section's owner.
- spec.md C-002 still cites `PACK_RELEASES`, which #503 removed; stale for the planner.
- Shared file: `docs/guides/consumer-setup.md` is also edited by the #501 Mission (C-004); whichever merges second rebases, via the Root Dispatcher.
- `docs/adr/README.md` regenerated rows 0089-0091 may conflict with the post-merge ADR index workflow; regenerate rather than hand-resolve.
Anti-pattern checklist: 1 N/A, 2 PASS, 3 N/A, 4 PASS (FR-009 by skills-direction.test.ts; FR-001 is covered by WP04), 5 PASS (no doctrine/kitty-variation/** change), 6 PASS, 7 PASS (noted above), 8 N/A.
