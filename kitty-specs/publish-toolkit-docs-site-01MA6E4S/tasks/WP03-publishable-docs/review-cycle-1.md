---
affected_files: []
cycle_number: 1
mission_slug: publish-toolkit-docs-site-01MA6E4S
reproduction_command:
reviewed_at: '2026-12-19T07:44:59Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP03
---

# WP03 review, cycle 1: changes requested

Reviewed commit 49ec7f4 (lane-c). WP01's `ci-cd-pipeline` promotion was applied for the run and then reverted. What passed:

- strict drafts-off check-links: 0 problems;
- drafts-off `pnpm build:site`: exit 0, 226 pages, no `[dk-sections]` line;
- `assert:site-links` and `assert:site-changelog`: OK;
- `validate:docs` and `validate:links`: OK;
- markdownlint on the 57 changed files: 0 issues;
- every new `github.com/open-kitty/doc-kitty/{blob,tree}/main/...` target exists.

The changes to ADRs 0013, 0023, 0026 and 0030 touch link targets only. I checked the corrected claims against `src/` in loader-and-schema, metadata-model, section-registry, slide-decks and large-hubs, and on ADR-0081, whose change is frontmatter only. They are accurate.

**Issue 1 (blocking): T010 / FR-005 is not implemented.**
- `src/scripts/validate-frontmatter.mjs` is unchanged.
- `src/tests/validate-frontmatter-related-draft.test.ts` was not created, although it is in `create_intent`.
- FR-005 and plan.md (verification for IC-02/03) require `pnpm validate:docs` to fail on a planted related-to-draft. It does not. I copied the commit's `docs/` tree, added `related: [architecture/builder-scripts]` to `architecture/overview.md`, and ran `validate-frontmatter.mjs`. It exits 0 with drafts on and with `DK_PUBLISH_DRAFTS=off`.
- The commit message says `check-links --strict` already does this and that "WP06 runs it". Nothing wires that up:
  - `validate:docs` does not call check-links;
  - `.github/workflows/ci.yml:149` runs the non-strict `validate:links`;
  - `tasks/WP06-ci-and-deploy.md:107-110` does not list a strict docs check.
- As things stand, nothing catches a related-to-draft before the build fails at `resolveRelated`.
- Fix: do either of the following.
  - Add the check to `validate-frontmatter.mjs` as T010 specifies. Reusing check-links' route and draft logic is fine. Add the CLI test with its positive control, plus a changelog fragment, because the check also runs on adopters' trees.
  - Or get the planner or Operator to amend FR-005 and the plan so the guarantee comes from `check-links --strict`. Then wire that check into `validate:docs` or CI in this WP and test it the same way.

**Issue 2 (blocking): the second bullet of T014 was not done.**
- `docs/guides/authoring.md:504` still links `https://open-kitty.github.io/doc-kitty/guides/scenarios-in-pages/`.
- Once the toolkit site serves `/doc-kitty/`, that URL is a 404. The page exists only in `example/docs/guides/scenarios-in-pages.md`, and the toolkit's `docs/guides/` has no such page.
- `assert:site-links` does not catch it because the link is absolute.
- Point it at `https://open-kitty.github.io/doc-kitty/example/guides/scenarios-in-pages/`, as T014 and FR-003 ask.

**Issue 3 (record needed): the dated changelog pages were edited without a recorded ruling.**
- `docs/changelog/2026-08-22-architecture-design-pass.md` and `docs/changelog/2026-08-22-markdown-extensions-research.md` received link-only fixes (folder link → `README.md`).
- T012 asks for the Operator's approval before editing a dated changelog page. The recorded ruling names ADRs 0013, 0023, 0026 and 0030 only.
- The edits are harmless. Cite a ruling that covers them, or get one.

**Note 4 (non-blocking): ADR index drift.** The `updated` bump on ADR-0081 adds one line of drift to the generated `docs/adr/README.md` table (2026-11-25 → 2026-12-19). `validate:adr-index` already fails at base 016497c: ADR-0040's date differs, and 0089-0091 are missing. The index bot regenerates the table, so nothing is needed here beyond awareness.

**Note 5 (optional): old-org issue links.** `docs/guides/mcp-server-quickstart.md:29,92` still link `github.com/spec-kitty/doc-kitty/issues/408` (old org). GitHub redirects them. Consider `open-kitty` while #502 is in hand.

**Out of WP03 scope (for the coordinator): NFR-003 artifacts are missing.** The drafts-off `site/dist` has no `llms.txt`, `api/index.json` or `rss.xml`. `site/src/pages/` has no such routes; `example/src/pages/` has them. The `assert-build-artifacts` set pinned in WP06 will fail. This belongs to the site package (WP02) or WP06.

Anti-pattern checklist:

| # | Check | Result |
|---|---|---|
| 1 | Dead code | N/A (no code changed) |
| 2 | Synthetic fixtures | N/A |
| 3 | Silent empty returns | N/A |
| 4 | FR coverage | FAIL (FR-005 has no check and no test) |
| 5 | Frozen surface | PASS (ADR edits are link-only, under the ruling) |
| 6 | Locked decisions | PASS (C-001: only source citations and two draft-or-excluded files link GitHub, no blanket rewrite) |
| 7 | Shared-file ownership | PASS (no overlap with lanes a, b or d) |
| 8 | Fragility | N/A |
