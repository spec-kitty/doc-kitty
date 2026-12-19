---
affected_files: []
cycle_number: 1
mission_slug: publish-toolkit-docs-site-01MA6E4S
reproduction_command:
reviewed_at: '2026-12-19T10:56:17Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP05
---

# WP05 review 1: changes requested (reviewer-renata)

Reviewed 4e72fe8 in lane-e. Build, gates, validation, markdownlint and the full suite (289 files, 5367 passed) are green. One live reference to the retired page breaks the a11y lane.

## Blocking

**Issue 1: the a11y lane still opens the retired page.**
`tests/a11y/sidebar-membership.spec.ts:77-78` runs `page.goto(href('guides/install'))` and expects exactly one `rel="next"` link. `example/dist/guides/install/` is no longer built. The page is a 404, and `dist/404.html` has no `rel="next"` link, so the `light` and `published-light` projects go red.
`grep "guides/install"` finds this line; the implementer's T024 sweep missed it, and vitest does not run it.
Fix: the sidebar entry just before `guides/markua-footnotes-malformed` is now `guides/github-alerts` (checked in the built dist: its next link is the malformed draft). Point the test there and update the comment on line 77.
This file is outside WP05's owned files. Note the coordination in the move-task record.

## Should fix

**Issue 2: the per-peer range association is gone.**
`src/tests/install-guide.test.ts:87-93` checks each peer name and each range as separate strings anywhere in the guide. The old table check (`| peer | range |`) tied each range to its peer.
Mutation: swapping the astro and markdown-remark ranges in `consumer-setup.md:176-177` leaves the test green (9/9). Release, single peer range and Node floor mutations do turn it red.
Fix: assert the pairing as the prose writes it, for example ``\`${peer}\` (\`${range}\`)`` with whitespace allowed (one peer per line wraps).

**Issue 3: `docs/ops/releasing.md` still names two install guides.**
- `:122` reads "The version also appears in two places", but now only one file is listed.
- `:90` reads "The install guides state it as expected".
- `:95` reads "the install page".
The `guides/install` grep misses these because they are prose.

## Nits (non-blocking)

- Nothing guards against the retired URL coming back. Re-adding `https://open-kitty.github.io/doc-kitty/example/guides/install/` to `consumer-setup.md` keeps the test green. No link gate catches it either, because a same-origin URL outside the base counts as a sibling site. A `not.toContain('/example/guides/install')` on the guide would pin that.
- `example/docs/README.md:23` now says the nightly smoke caught the base-less defect under `/doc-kitty/example/`. It caught it under `/doc-kitty/`.
- `consumer-setup.md:180-181`: the reflow leaves a one-word line ("track:").
- The comments in `install-guide.test.ts:7` and `assert-build-artifacts.mjs:173,219` cite ADR-0092. That ADR exists only in lane-a (WP01), so it resolves at consolidation.

## Checklist

1. Dead code: N/A (no production code).
2. Synthetic fixture: PASS (the test reads the real guide, package.json and fixture).
3. Silent empty return: N/A.
4. FR coverage: PASS (FR-004: the retired copy is absent, the guide is pinned, and getting started links the guide).
5. Frozen surface: PASS.
6. Locked decision: PASS. No redirect from `/guides/install/`. The baselined legacy-demo stub `/guides/install.html` now goes to getting started.
7. Shared-file ownership: `consumer-setup.md` and `releasing.md` also change in #505 (4381720). `git merge-tree --write-tree HEAD origin/main` merges cleanly. The Issue 1 file is outside WP05's owned files.
8. Production fragility: N/A.
