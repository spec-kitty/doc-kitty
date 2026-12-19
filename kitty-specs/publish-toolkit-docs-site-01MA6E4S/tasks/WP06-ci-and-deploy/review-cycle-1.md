---
affected_files: []
cycle_number: 1
mission_slug: publish-toolkit-docs-site-01MA6E4S
reproduction_command:
reviewed_at: '2026-12-19T10:28:39Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP06
---

# WP06 review, cycle 1: changes requested

Reviewer: claude::reviewer-renata. Range db0ee51..65fccf2 (d25930e feat, 65fccf2 fix), checked in lane-f and end to end on all lanes merged (lane-f + c + e).

The work runs end to end. One checklist item fails (FR coverage), so the review cannot approve. The fixes are small.

## Issue 1 (blocking, checklist 4): FR-009 has no test

- No test pins the deploy gate. The `if:` at `.github/workflows/deploy.yml:66-71` could drop `repo_docs` with every test still green. Nothing pins the assembly step, the `pages-dist` upload or the `build-site` composite in deploy either.
- Fix: add a workflow test in `src/tests/pdf-workflows.test.ts` or `src/tests/draft-publication-workflows.test.ts` (both are owned files). It should check four things:
  - the build gate lists `repo_docs` and not `repo_meta`;
  - the build job uses both `./.github/actions/build-example` and `./.github/actions/build-site`;
  - `assemble-pages.mjs` runs after the PDF step and before the upload;
  - the upload `path` is `pages-dist`, and there is exactly one upload.

## Issue 2 (should fix, NFR-002): drafts off for the site is unpinned

- `draft-publication-workflows.test.ts:111-120` checks that `build-example/action.yml` never sets `DK_PUBLISH_DRAFTS`. There is no matching check for `build-site/action.yml`. If someone adds `DK_PUBLISH_DRAFTS: on` to that action, deploy publishes the toolkit site's drafts and no test notices.
- Fix: extend that test to the site's composite. Also pin the ci.yml `build-site` job: it uses the composite (`ci.yml:577`), and the site gates read `site/dist-nodrafts` with the setting off.
- Optional: assert that ci.yml's `ci-ok` needs and env include `build-site` and `site-a11y`. A missing env value already fails closed at runtime.

## Issue 3 (should fix): the site gate keeps a second definition of "draft"

- `.github/scripts/assert-site-artifacts.mjs:19-41` and `:99-107` re-implement the draft check with a frontmatter regex and their own `routeOf`. The toolkit already has the authority for this, `draftRoutesOf` in `src/lib/draft-publication.mjs`. `assert-build-artifacts`, `check-links` and `check-redirect-coverage` all use it.
- The two definitions already disagree. `draftRoutesOf(docs)` counts the `changelog/unreleased/*` fragments as draft routes, and the regex does not.
- Fix: call `draftRoutesOf(docs, <site index names>)` and check `<dist><route>index.html`.
- Also drop `--exclude changelog/unreleased` at `ci.yml:594`. I ran the gate on `site/dist` without it and it passes. Keeping it hides the case where the site starts publishing fragments.
- Keep the fixture tests. The positive control and the planted defects are good.

## Issue 4 (docs): the design doc and a comment no longer match the workflows

- `docs/architecture/ci-cd-pipeline.md` misses the separate `site-a11y` lane in three places:
  - the lane matrix (line 84) folds the a11y smoke into `build-site`;
  - the Job DAG has no `site-a11y` node;
  - the `ci-ok` needs list (line 134) leaves out `site-a11y`.
- Update all three to match `ci.yml` (`ci-ok` needs `build-site` and `site-a11y`).
- The comment at `.github/workflows/deploy.yml:114` says "same key as the CI lane". The deploy key now also hashes `docs/**`, so it no longer equals the `build-example` key at `ci.yml:248`. Reword the comment.

## Advisory, not blocking

- Only deploy prints and gates the site's PDFs (`deploy.yml:156-157`). No PR lane runs them, so a print regression first shows up as a failed mainline deploy. I ran both steps by hand and they pass: `site.pdf`, 217 pages, about 20 MB, 54 s. Consider adding them to the advisory `pdf` lane or a follow-up issue.
- Path and ownership deviations, all acceptable with the rationale recorded here:
  - The tests are `.github/scripts/*.test.mjs`, not `src/tests/assemble-pages.test.ts`. CI code-quality runs them at `ci.yml:112`.
  - The smoke is `tests/a11y-site/` with `playwright.site.config.ts`, not a project in `playwright.config.ts`. It needs its own dist, base and webServer, and the example's `testDir` does not pick it up twice.
  - The new `assert-site-artifacts.mjs` takes the place of a `--profile site` flag on `assert-build-artifacts.mjs`.
- `site/src/pages/*` (WP02's package, out of map) is appropriate. The five routes are thin wrappers over `@open-kitty/doc-toolkit/routes`, written as the example writes its own, and NFR-003 needs them. Coordination note: these files belong to WP02.

## Verified first-hand

- `node --test .github/scripts/*.test.mjs`: 38 pass. The assembly and the site gate each have a positive control on a shared fixture, and the classifier and ci-ok tables are extended.
- vitest, all pass (38): plantuml-workflow-services, draft-publication-workflows, merge-queue-ready, pdf-workflows. All 10 PlantUML image lines and the consumer guide carry one digest.
- Classifier: filters.yml, `GROUP_GLOBS` and the design doc's change-surface map agree on every group, including `repo_meta`.
  - `docs/**` alone runs doc-sanity and build-site, with no code-quality and no example build (NFR-001).
  - `agents/**` alone runs doc-sanity only.
- ci.yml:
  - `build-site` and `site-a11y` are in `ci-ok` needs, env and `REQUIRED_LANES`;
  - the example's three `--base` flags are `/doc-kitty/example`;
  - `build-site` uses the same composite as deploy.
- The hand-made merge db0ee51 resolves `package.json` correctly: lane-d's `/doc-kitty/example` and lane-b's site scripts are both kept.
- End to end, drafts off, every lane merged:
  - both builds succeed;
  - assert-site-artifacts, site links and site changelog (13 releases) all pass;
  - the example's artifacts, links, changelog and redirect coverage (29/29) all pass;
  - the assembly puts the toolkit hub at `out/index.html` and the example hub at `out/example/index.html`, and `out/guides/consumer-setup/index.html` exists.
- Non-vacuity on real output:
  - the site gate fails a drafts-on `site/dist`, naming the adr/template, builder-scripts and plans/journeys pages;
  - the site-a11y run passes 8 of 8, including the positive control.
- #297 wait:
  - with Expressive Code's script blocked, axe reports `scrollable-region-focusable` (serious) on 32 nodes of the guide;
  - with the script running, the wait settles in about 280 ms and the violation is gone.
  - The wait checks the exact attribute axe needs, disables no rule and fails on timeout, so it is a fair settle condition and not a mask.
  - Readers without JavaScript still meet the issue, which is upstream and tracked in #297.

## Not verified

- actionlint is not installed here.
- None of the workflows has run on GitHub: Pages deploy, artifact upload and download between `build-site` and `site-a11y`, the nightly lychee and Lighthouse runs on the live URLs, and the beoe cache keys.
