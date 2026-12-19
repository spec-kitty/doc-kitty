---
affected_files: []
cycle_number: 1
mission_slug: publish-toolkit-docs-site-01MA6E4S
reproduction_command:
reviewed_at: '2026-12-19T07:05:38Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP01
---

# WP01 review, cycle 1: changes requested

Reviewed `dac96d0` (lane-a). ADR-0092 is sound: its history claims check out, ADR-0007 is unchanged, the charter edit matches the ADR, and all four validators pass. Two consistency defects in the design doc block approval. The rest are small.

## Blocking

**Issue 1: The `code` lane rows contradict the lane matrix.**
- The matrix (`docs/architecture/ci-cd-pipeline.md:84`) and the ops table (`docs/ops/ci-cd.md:115`) both run `build-site` for `code`.
- The prose still lists the old set: the "Code-only PR" bullet (`docs/architecture/ci-cd-pipeline.md:107-108`) and the `src/**` acceptance criterion (`:281-282`) give `code-quality` + `build-example` + `doc-sanity`.
- Fix: add `build-site` to both lines. WP06 tests against this map, so the prose and the matrix must agree.

**Issue 2: The change-surface map does not classify the new `site/` package.**
- The `code` row (`docs/architecture/ci-cd-pipeline.md:58`) lists `src/**`, `example/src/**` and `example/*.{ts,mjs,js,json}`, but nothing under `site/`.
- Under first-match-wins, a change to `site/astro.config.mjs`, `site/package.json` or `site/src/**` matches no group. It would run no lane, yet it changes the deployed toolkit site.
- Fix: add the `site/` build config and code to the `code` row (for example `site/src/**` and `site/*.{ts,mjs,js,json}`), the same way the example is listed.
- Also change the `example_content` meaning (`:60`) from "The **deployed** site's content/assets" to the *example* site's content, now that two sites are deployed.
- WP06 (`.github/filters.yml`) has to mirror this. Say so in your hand-off.

## Non-blocking (fix while you are in the files)

3. `docs/ops/ci-cd.md:188-190`: "Reading a red `ci-ok`" lists the typical red lanes but not `build-site` (toolkit build, link gate, artifacts, a11y smoke). Add it.
4. `docs/ops/ci-cd.md:131-132`: "publishes them with the site" is singular. The design (`ci-cd-pipeline.md` Deployment section) and plan.md print PDFs for each site at its own base. Make the ops page say the same.
5. Wrapping: `docs/ops/ci-cd.md:172-173` and `.kittify/charter/interview/answers.yaml:40` were edited without reflowing, so one line is over 100 characters. Reflow them to the surrounding width.

## Coordination note (no action required in WP01 unless the planner says so)

- ADR-0092 is `active` and lists `architecture/ci-cd-pipeline` (still `doc_status: draft`) in `related`. That matches the WP prompt.
- It is one more hit for WP03's new related-to-draft check (T010/T011), and it is in a file WP03 does not own. `docs/ops/ci-cd.md` (WP01-owned) and the immutable ADR-0007 have the same hit.
- Because ADR-0007 cannot be edited, the mission needs one ruling for this design doc: promote it, or exempt it. The planner or Operator should make that call. This WP should not change it alone.

## Accepted deviations (recorded, no change needed)

- The fragment is named `501-publish-toolkit-docs-site.md`, not the planned `publish-toolkit-docs-site.md`, because `docs/changelog/unreleased/README.md` requires `<issue>-<slug>.md`. It is outside `owned_files` by name only.
- `charter.md` is curated and display-only ("`charter generate` never overwrites it"), so it is right to edit both it and `answers.yaml` by hand. The two say the same thing. `charter.yaml` has no deployment line to change.
- The ADR index is not hand-edited. ADR status "Proposed (2026-12-19)" matches the house practice (ADR-0090, ADR-0091).

## Operator gate (T003)

The charter diff (`.kittify/charter/charter.md:65-70`, `answers.yaml:33-40`) still needs the Operator's own review before merge. Call it out in the next review request.
