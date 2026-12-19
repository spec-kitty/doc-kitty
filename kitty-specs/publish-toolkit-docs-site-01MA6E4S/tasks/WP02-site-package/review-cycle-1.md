---
affected_files: []
cycle_number: 1
mission_slug: publish-toolkit-docs-site-01MA6E4S
reproduction_command:
reviewed_at: '2026-12-19T07:15:24Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP02
---

# WP02 review, cycle 1: changes requested

Reviewer: claude::reviewer-renata. Reviewed range f669adad7198..f7e67106bd9a in the lane-b worktree.

## Verified first-hand (all pass)

- `pnpm install --frozen-lockfile`: exit 0, lockfile up to date.
- `DK_PUBLISH_DRAFTS=on ASTRO_TELEMETRY_DISABLED=1 pnpm build:site`: exit 0, 229 pages.
- `site/dist/index.html` is the toolkit hub (`docs/README.md`, "DocKitty — Toolkit Documentation").
- `site/dist/changelog/releases/` renders CHANGELOG.md with [Unreleased]. `assert-changelog-page.mjs site/dist --changelog CHANGELOG.md --page changelog/releases` passes (13 releases), run by hand.
- Source links: 191 of 192 distinct repo links point at `blob/main/docs/...`; the other is `blob/main/CHANGELOG.md`. No link contains `..`. The only `site/../` text in the output is the fragment's own prose.
- No symlink: no mode 120000 entry in git, and none under `site/` or `docs/`.
- `src/tests/page-formats.test.ts`: 34 of 34 pass. The new test has a positive case and a negative case on the same fixture.
- `build-site/action.yml` differs from `build-example/action.yml` only in comments, name and description, and `pnpm build:site`.
- Example build (drafts on): exit 0. `pnpm assert:changelog`: OK. The example's source links are unchanged (`blob/main/example/docs/...`).
- `pnpm validate:changelog` and `pnpm validate:docs`: exit 0 (227 files, 4 description-length warnings that were already there).
- `siteDir: 'site'` instead of the prompt's `'.'` is correct. `chrome-options.ts:19-20` defines `siteDir` as "the repo-relative folder of the site". With `'.'`, every page would get no source link.
- The `sourceLink` change is safe for adopters. `posix.normalize` leaves an ordinary path unchanged, so the example's links are identical. The only new `undefined` is for a path that would leave the repository, which was a broken link before. `node:path` is already used in other `src/lib` modules, and this module runs server-side only.

## Issue 1 (blocking, checklist item 4): FR-011 has no assertion

Nothing asserts that the toolkit site renders the release history. The example has `pnpm assert:changelog`; the site has no equivalent. WP06's pinned gate set for `build-site` (WP06 T026) does not include one either, so a regression in the site's `changelog/releases` page would ship unnoticed.

Fix: in root `package.json`, add `"assert:site-changelog": "node src/scripts/assert-changelog-page.mjs site/dist --changelog CHANGELOG.md --page changelog/releases"`, next to `assert:site-links`. It passes today; I ran it by hand. Then put it in the WP review notes, so that WP06 adds it to the `build-site` lane. That is a coordination note for WP06, not a change you make in WP06's files.

## Issue 2 (blocking unless a rationale is recorded): the loader was not moved, as plan and prompt ask

`plan.md:125` says "Where it is shared it moves into the toolkit or a shared module, not a copy". T007 says "Move `example/src/changelog-loader.ts` to a module both import". Instead, `site/src/content.config.ts:14` imports `../../example/src/changelog-loader`, and `site/tsconfig.json:3` includes the example's file. This meets "no second copy", but it brings in two problems that the plan's shape avoids:

- The site now depends on another package's `src/`, through an edge that `site/package.json` does not declare. The loader's own imports (`@open-kitty/doc-toolkit/scripts/changelog.mjs`, `astro/loaders`) resolve from `example/node_modules`. The site build therefore needs the example's install: a filtered install such as `pnpm install --filter site...` would break it, and only the full frozen install in the composite action hides this.
- `example/` is the adopter showcase (see `src/tests/example-adopter.test.ts`). Its `src/` now also serves the toolkit's own site, so a change made there "for the example" silently changes the toolkit site.

Fix (preferred): `git mv example/src/changelog-loader.ts src/lib/repo-changelog/index.ts`. Keep it unexported, as T007 allows, and import it by relative path from both `example/src/content.config.ts` and `site/src/content.config.ts`. All three paths are in your owned files. Then re-run `pnpm assert:changelog` on the example to show its behaviour is byte-identical.
Alternative: keep the import, but record the deviation and why it is acceptable in the WP review notes and the plan's decisions, as an explicit accommodation.

## Issue 3 (non-blocking): the fragment and the code comment overstate the old failure

`docs/changelog/unreleased/source-link-docs-outside-site.md:6-10` says "which the host does not resolve". `src/lib/page-formats.ts:127-129` says "hosts do not resolve `..` in a source URL". In practice, a browser removes the dot segments from an `href` (WHATWG URL parsing) before the request is sent, so a click on `blob/main/site/../docs/x.md` likely reached the right file. What was really wrong is the URL as it is shown and copied, and as machine outputs carry it. Reword both to say that the link now carries the clean repository path (`blob/main/docs/...`) instead of `site/../docs/...`. Keep the "Before, … Now, …" form.

## Issue 4 (non-blocking): the adopter docs do not describe the new behaviour

The charter's living-documentation rule (`.kittify/charter/charter.md:83-84`) asks for a docs update. `docs/guides/consumer-setup.md:1280-1282` describes `siteDir`, but it does not say that a `docsDir` outside the site's folder is supported, or that a path that would leave the repository gets no source link. Add one sentence. #505 also edits this file, so coordinate the rebase as the prompt says.

## Anti-pattern checklist

1. Dead code: PASS (no new public module. The `sourceLink` change has live callers through `page-formats-route.ts`.)
2. Synthetic-fixture test: PASS (the test calls `sourceLink` itself.)
3. Silent empty return: PASS (the new `return undefined` has a comment saying why.)
4. FR coverage: FAIL for FR-011 (Issue 1). FR-001 and NFR-002 are structural and checked by the build. WP06 owns their CI gates.
5. Frozen surface: PASS.
6. Locked decision: PASS (no symlink. `docsDir` is used, as `plan.md:90` requires.)
7. Shared-file ownership: PASS with notes. `docs/changelog/releases.md` is required by the loader's marker contract (`changelog-loader.ts:145-148`), and no page collides with it. `src/lib/page-formats.ts` and its test fall outside the map, and the commit message gives the rationale.
8. Production fragility: PASS (no new `raise`/`throw`.)

## Not verified

- Drafts-off build (this is WP03's content fix, as recorded).
- Diagram build-render (no PlantUML server).
- The full `pnpm test` suite (taken from the implementer's record: 288 files, 5,369 tests).
- CI execution of the composite action. It is not wired until WP06.
