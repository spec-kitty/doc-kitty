# Doc Kitty 0.8.0 qualified against the Wayfinder docsite (E6, 2026-12-12)

This is strand E6 of Operation Enlightened Kitty. It uses the real Wayfinder
docsite as the consumer qualification scenario for Doc Kitty 0.8.0. The
deliverables are a qualification of the agreed 0.8.0 scope, a gap list of
general-purpose capabilities (filed as issue drafts), and the decisions that
need authority. It changes no doc-kitty or Wayfinder file outside this branch.

Labels used below:

- **Observed:** I built it, ran it or read it in code.
- **Claimed:** it appears only in a PR or issue text.
- **Recommendation:** my reading.
- **Decision:** referred upwards, not taken here.

## Baselines and method

| Item | Revision |
|---|---|
| doc-kitty `main` | `1274cc8` (2026-12-12 07:25 UTC; includes the merged #462) |
| Wayfinder `main` | `5722e8f` (unchanged since the triage) |
| #468 (#466 visibility) | `d97603b` |
| #469 (#467 doctrine) | `4a4ad75` |
| #470 (#465 `when_status`) | `83c8867` |
| #471 (#464 ADR-index bin) | `dc0c022` |
| #472 (ADR index regen) | `d671253` |
| #455 | `fa8b383` |
| #459 | `400885f` |

All PR heads were read at about 11:25 UTC.

**Practical runs.** I ran these in scratch copies. Nothing was pushed to
Wayfinder.

1. **Wayfinder site, published 0.7.1.** `npm ci` from GitHub Packages, then
   `npm run build`.
2. **Wayfinder site against doc-kitty `main`.** A packed tarball of `src/` at
   `1274cc8`, then the same build. Then the same build with `print: true` and
   `pdf: { sections: true }`, followed by `dockitty-pdf`.
3. **#470 on Wayfinder's real `docs/`.** Its `validate-frontmatter.mjs`, with a
   charter declaring `when_status: { active: [verified] }`.
4. **#471 on Wayfinder's ADRs.** `generate-adr-index.mjs` with `--check`,
   `--check-ids` and both modes together, as Wayfinder's workflow calls it.

**Limits.**

- Playwright's pinned browser build (1234) differs from the one installed in
  this container (1243). I linked the two to run `dockitty-pdf`; Wayfinder's CI
  would install the matching build.
- Wayfinder's own `check-navigation` script was not rerun.
- #469 was reviewed from its PR text and file list only. It does not touch
  Wayfinder.
- The needs below come from Wayfinder's files at `5722e8f`, from the builds,
  and from authoring friction reported by E5 on 2026-12-12 (Wayfinder branch
  `claude/wayfinder-charter-domain-evolution` at `710d6fc`; *reported*, not
  re-observed here). Section 1.1 lists what E5 reported.

## 1. Wayfinder's needs, observed

| Need | What Wayfinder does today (observed at `5722e8f`) | Doc Kitty today | Tracked |
|---|---|---|---|
| **Logical grouping independent of storage** | Hand-writes the whole sidebar. `site/src/navigation.mjs` is 363 lines. A `routeMiddleware` keeps prev/next on the site, and an "Overview" relabel is done by hand. | The generated sidebar groups by folder only. A consumer sidebar loses all shaping. | #463 (D6 open; no milestone) |
| **Navigation hierarchy and discoverability** | Writes its own coverage check, `site/scripts/check-navigation.mjs` (761 lines). 251 of the 261 pages are `draft`, and the site publishes them deliberately ("a published page is not an approved page"). | Published drafts are left out of hub listings, site search, `llms.txt` and the agent API. **Observed on the built site:** 151 pages emitted, 11 in site search, 10 in `llms.txt` and `api/index.json`, 141 `noindex`, and hub cards on only 3 of 8 hubs. | **Gap G3** (new) |
| **Cross-cutting architectural collections** | 140 of 150 published pages carry `tags`, for example `source-record` 49, `domain-architecture` 37, `intended-architecture` 23 and `candidate` 24. The ADR-0003 views are stated in body text ("*View: logical architecture.*"). | `tags` is parsed, sent to the agent API and shown on some layouts' cards. There are no tag pages and no listing of pages by tag, type, kind or status. | **Gap G4** (new); #289 is adjacent |
| **ADR indexing** | Calls `scripts/generate-adr-index.mjs` by path in CI. | #471 publishes `dockitty-adr-index`. | #464 / #471 **qualifies** (2.1) |
| **Status and verification** | ADR-0001: a knowledge page is approved when it is `active` with a human `verified` entry. An ADR is approved through its `## Status`. 10 pages are `active`: 5 ADRs with no `verified`, and 5 pages with it. | #470 adds `required_fields.when_status`, presence only, applied to every page. `verified` is not rendered (#279). A draft notice exists (ADR-0062). | #465 / #470 **partly qualifies**, gap G6. Display: #279 |
| **Diagram presentation** | 142 Mermaid fences, rendered client-side ("the build has no Chromium"). A bounded-context canvas is drawn with heading-scoped CSS (`site/src/styles/canvas.css`). | Client and build modes. Print and PDF are now on `main` (#462). | **Gaps G1 and G2** (print and PDF). #369/#370 (build-mode readability). The canvas could use a theme `kind` layout; that is a consumer choice. |
| **Stable links** | 106 hand-written `github.com/spec-kitty/wayfinder/blob|tree/main/…` links to files outside `docs/`, and 403 into the excluded `research/`. They are written so the Markdown "reads the same on GitHub" and on the site. No renames yet. | Relative links that leave the docs root are left alone, and the built-link gate reports them. A redirect-coverage gate (`dockitty-check-redirect-coverage`) exists; Wayfinder doesn't use it. | **Gap G5** (new); #399 |
| **Publication visibility** | `exclude: ['research']` works. Drafts are published. The package visibility for fork PRs is recorded as "not verified". | The draft notice works. `exclude` works for the site. #468 records the package as public. | #466 / #468: qualifies **on the Architect's confirmation** |

### 1.1 Authoring friction reported by E5

- **Four places to update per new page.** Adding a page means editing the
  sidebar module and three hand-kept indexes: a numbered reading list in
  `docs/architecture/README.md`, tables in `architecture/domain/README.md`,
  and `changelog/README.md`. This feeds G3 (hubs list their children), G4
  (collection blocks) and #463 (generated groups).
- **Coverage is checked only after a build.** `npm run validate` does not show a
  page missing from the navigation; only the post-build check does. #463's
  coverage validation should run before the build.
- **Frontmatter errors don't say how to fix them.** An unquoted ": " gives
  "unparseable frontmatter" with no hint. **G8.**
- **Views and standing are prose, not metadata.** The ADR-0003 view is an
  italic line, and the standing of a statement (Decided or Candidate) is a bold
  word in prose. So no collection by view or standing is possible. Standing at
  statement level is prose by nature, and the toolkit should not model it.
  Whether to put the view in frontmatter or `tags` is Wayfinder's choice (E5).
  Once the view is metadata, G4 serves it.
- **Identifier families.** `X-nn`, `INV-nn`, `D-nn` and others are defined in
  tables. An author greps to find the next free id. **G10.**
- **Client-mode Mermaid errors go unnoticed.** A semicolon in a sequence message
  silently broke a diagram. **G9.**
- **Links to excluded research.** Absolute GitHub links into the excluded
  research are unchecked, point at `main` (and so are broken on stacked or
  unmerged branches), and cannot follow a rename. Heading-anchor links break
  when a heading is reworded. That is caught inside `docs/`, not through
  absolute URLs. **G5** covers both: relative links become checkable, and `ref`
  follows the branch.
- **Portable documents.** A self-contained transfer document was assembled by
  script from nine pages. **G11.**
- **What works:** `related` and `audience`, the link checker and frontmatter
  validation all work as intended.

## 2. The 0.8.0 PRs, reviewed and qualified

### 2.1 #471, `dockitty-adr-index` (closes #464): qualifies

**Observed** on Wayfinder's ADRs:

- `--check` returns 0 ("regeneration-clean").
- `--check-ids` returns 0 (6 ADRs, unique).
- `--check --check-ids` together returns 2 with the usage text.

Wayfinder runs the two modes separately, so its calls are unaffected. The
custom `Withdrawn` status is kept. CI is green apart from `code-quality`, which
was still running.

**Overlap with #356.** It satisfies #356's duplicate-id criterion only.

**Overlap with #472.** #472 regenerates doc-kitty's own index with `main`'s
script. It has no file overlap with #471.

### 2.2 #470, `required_fields.when_status` (closes #465): mechanism sound, not adoptable as Wayfinder needs it

**Observed:** with `when_status: { active: [verified] }`, Wayfinder's real tree
fails **5 files**: ADR-0001, ADR-0003, ADR-0004, ADR-0005 and ADR-0006. All are
`active` with no `verified`, which is correct under Wayfinder's ADR-0001: ADRs
are approved through `## Status`, knowledge pages through `verified`. ADR-0088
gives the rule no scope by section, type or kind.

Wayfinder has two ways out:

- **(a)** add `verified` to accepted ADRs. That is a governance choice for
  Wayfinder and E5.
- **(b)** the toolkit scopes the rule. That is the general capability: other
  consumers will also have one approval mechanism for ADRs and another for
  pages.

**Recommendation:** add an optional scope (`types`, `kinds` or `sections`) to
#470 before it merges, while the key is unreleased. That is cheaper than a
compatible extension later. Gap **G6**, decision **D11**.

**Other findings:**

- **Cross-PR note, claimed in #470 and confirmed by reading:** #469's doctrine
  says agents never set `verified`. Whichever of the two lands second must tell
  agents to leave pages `draft`.
- **Merge conflict risk:** #469 and #470 both edit `src/lib/vocabulary-core.mjs`.
- **ADR-0088** will leave doc-kitty's ADR index stale until it is regenerated
  (see 2.5).

### 2.3 #468, package visibility (refs #466): qualifies on confirmation

**Claimed:** it records the package as public by the Architect's decision. It
adds a release `visibility` job that fails on a mismatch and warns when it
cannot read the setting. It updates the install docs.

The PR holds itself as "do not merge before the Architect confirms the package
setting". This session cannot read `orgs/*/packages`. It closes the uncertainty
Wayfinder's governance page records, but only once the confirmed date is filled
in. #408 (the MCP package) is explicitly undecided.

### 2.4 #469, Kitty Variation doctrine (refs #467): not Wayfinder-facing

**Claimed:** the pack is generated from `vocabulary-core.mjs` and passes
`readPack` with no warnings.

There is a real finding: open-packs has no `common-docs` pack at the pinned
commit, so the descriptor depends on `writing` `>=3.6,<4`. The real proof is
`charter pack validate` in open-packs. The PR carries a draft of the open-packs
companion issue, which still needs to be raised (D7).

Overlaps: #470 (above), and `.github/filters.yml`, which makes the PR run
every lane.

### 2.5 #472, ADR index regeneration: correct, and the root cause needs a decision

**Claimed and plausible:** the ADR index bot has been unable to open PRs since
2026-11-07, because Actions may not create PRs in this repository. The workflow
exits 0 with only a warning, so 12 rows went missing without anyone noticing.

#472 fixes the symptom. ADR-0088 (#470) and ADR-0089 (#459) will each make the
index stale again. **Decision D13:** allow Actions to create PRs, or make the
fallback fail loudly.

### 2.6 #462, print and PDF (merged): default safe, opt-in broken on Wayfinder

**Observed:** building Wayfinder against `main` gives output byte-identical to
0.7.1 apart from hashed `_astro/` assets. The opt-in design holds for
consumers that don't opt in.

With `print: true` and `pdf: { sections: true }`:

- **The build fails.** `/print/architecture` and `/print/research` raise
  "Invalid frontmatter props passed to `<StarlightPage/>`: description: Too big:
  expected string to have <=180 characters". The print route passes the
  section's `sections.yaml` `purpose` as the page description
  (`src/lib/routes/print-injected.astro:122,155`). `purpose` has no length limit,
  and Wayfinder's run to about 290 characters.
- **An excluded folder still gets a print route.** `/print/research` is built
  although `research` is excluded (ADR-0070).
- **The workaround works.** With both sections excluded, the build passes and
  `dockitty-pdf` prints `adr.pdf` (6 pages).
- **Diagram-heavy sections time out.** `context.pdf` fails at the default 30 s
  ("client-mode diagrams were not drawn"). It prints with `--timeout 240000`:
  59 pages, 40 client-rendered diagrams, about 60 s.

These are gaps **G1** and **G2**.

### 2.7 #455 and #459: outside 0.8.0

- **#455** (TOM evidence index) is draft with CI green at `fa8b383`. It does not
  touch Wayfinder's needs.
- **#459** (paged hub listing) is draft, still based on `1acc49f`, and now
  `dirty` (conflicts with `main` after #462). It is still blocked on core #7854
  (D4). It matters to Wayfinder only indirectly: a cap per group in #463 needs a
  listing target, and #459 provides that.

### 2.8 The 7 original 0.8.0 issues

- **#266** (`docsDir` outside the project) is shown working in practice:
  Wayfinder builds from `site/` with `docsDir: '../docs'`. The issue's own ask
  (a test and docs) remains.
- **#434** (`Hub.astro` reads the registry from `cwd/docs`) affects every
  `../docs` consumer, Wayfinder included. Wayfinder's section order in hub
  listings falls back to the frozen default. That stays invisible only while
  G3 hides its draft children.
- None of #150, #262, #263, #265, #278 or #280 has started. None is a Wayfinder
  need, except #280 and #279 for showing provenance and approval.

## 3. Verdict

**0.8.0 as scoped does not meet Wayfinder's needs.**

It meets these:

- **ADR indexing:** #471.
- **Publication visibility of the package:** #468, once confirmed.

It partly meets this:

- **Status and verification:** #470 works mechanically, but Wayfinder cannot
  adopt it unchanged (G6), and approval is not shown to readers (#279).

It does not address these:

- **Logical grouping:** #463 (D6).
- **Discoverability of a draft-heavy site:** G3.
- **Cross-cutting collections:** G4.
- **Out-of-tree and stable links:** G5.

It ships a print/PDF feature that fails on Wayfinder when turned on (G1, G2).

**Recommendation (D12 decides):**

- **For 0.8.0 to be qualified:**
  - land #471 and #472;
  - land #470 **with** G6, or Wayfinder chooses option (a);
  - land #468 on confirmation, and #469 when D7 is settled;
  - fix G1;
  - move the 7 unstarted issues to 0.9.0;
  - regenerate the ADR index once more after the merges.
- **For a 0.9.0 "consumer docsite" set, driven by Wayfinder:** #463 (after D6),
  G3 (after D10), G4, G5 and #279, with #434 folded into G3.

## 4. Gap list: issue drafts (general-purpose; none Wayfinder-specific)

Drafts are in [`issue-drafts/`](./issue-drafts/), numbered after the first four.

| # | Draft | Kind | Size | Proposed milestone |
|---|---|---|---|---|
| G1 | [`5-print-route-description-and-excluded.md`](./issue-drafts/5-print-route-description-and-excluded.md): the print route breaks on a section `purpose` over 180 characters, and builds routes for excluded or empty sections | bug | S | 0.8.0 |
| G2 | [`6-pdf-diagram-wait.md`](./issue-drafts/6-pdf-diagram-wait.md): `dockitty-pdf`'s diagram wait does not scale with diagram count, and its failure gives no remedy | enhancement | S | 0.8.0 or 0.9.0 |
| G3 | [`7-draft-listing-policy.md`](./issue-drafts/7-draft-listing-policy.md): a site policy to list published drafts in hubs and site search (and optionally in the agent surfaces), still `noindex` | enhancement, **needs decision D10** | M | 0.9.0 |
| G4 | [`8-collections-by-metadata.md`](./issue-drafts/8-collections-by-metadata.md): collections, meaning tag pages and a listing block that selects pages by `tags`, `type`, `kind` or `doc_status` | enhancement | M–L | 0.9.0 |
| G5 | [`9-repository-links.md`](./issue-drafts/9-repository-links.md): relative links that leave the docs tree, or point into an excluded folder, rewritten to a configured repository URL | enhancement | M | 0.9.0 |
| G6 | [`10-when-status-scope.md`](./issue-drafts/10-when-status-scope.md): scope `when_status` by type, kind or section | enhancement, **D11** | S | 0.8.0 (as a #470 change) |
| G7 | [`11-consumer-build-noise.md`](./issue-drafts/11-consumer-build-noise.md): empty optional collections and the missing 404 entry warn on every consumer build | chore | S | 0.9.0 |
| G8 | [`12-frontmatter-error-hints.md`](./issue-drafts/12-frontmatter-error-hints.md): frontmatter errors that name the fix (an unquoted colon, an over-long description) | enhancement | S | 0.9.0 |
| G9 | [`13-diagram-syntax-gate.md`](./issue-drafts/13-diagram-syntax-gate.md): a diagram syntax check that also covers client-mode sites, before the build | enhancement | M | 0.9.0 |
| G10 | [`14-defined-identifiers-index.md`](./issue-drafts/14-defined-identifiers-index.md): defined identifiers, with an index, a collision check and the next free id | enhancement, needs design | M–L | 0.9.0+ |
| G11 | [`15-markdown-bundle-export.md`](./issue-drafts/15-markdown-bundle-export.md): bundle pages into one portable Markdown document, reusing the print layer's rewrite rules | enhancement | M | 0.9.0+ |

The navigation coverage check is not a separate draft. It belongs in #463's
design, since its desired-capabilities list already names it.

## 5. Decisions referred

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D6 | #463 logical navigation groups | A (frontmatter), B (registry), C (hybrid) | C, or B first. It is Wayfinder's top need. Schedule it for 0.9.0 now. |
| D10 | May published drafts appear in hubs, site search and the agent surfaces? This changes the documented rule that "the four listing surfaces never include a draft". | (a) keep the rule; (b) a site-level opt-in policy per surface (G3); (c) a per-status listing table in the charter | (b). Default unchanged, so the byte-identical gate holds. |
| D11 | Wayfinder's ADRs under `when_status` | (a) Wayfinder adds `verified` to accepted ADRs; (b) the toolkit scopes the rule (G6) before #470 merges | (b). It is general and cheap while unreleased. (a) remains Wayfinder's choice. |
| D12 | 0.8.0 release scope | as in section 3, or hold for the full milestone | Qualify on the reduced set plus G1 and G6. Move the rest. |
| D13 | ADR index bot cannot open PRs | allow Actions to create PRs; make the fallback fail; manual | Allow Actions to create PRs, and fail loudly as well. |
| D2, D3, D4, D7, D8, D9 | unchanged from the triage | see `README.md` section 7 | D7 is now concrete: #469 carries the open-packs companion text. |

No material conflict with Wayfinder guidance was found. Every gap is proposed
as a general capability. Wayfinder appears only as the worked example.

## 6. After the Architect's rulings of 2026-12-12 (R-1 to R-3)

### 6.1 Is #463 needed for 0.8.0? Recommendation: no

R-1 includes #463 only "if necessary for meaningful qualification against
Wayfinder's intended documentation structure". The evidence says it is not
necessary.

- **The structure is realised today, mechanism aside.** The Architect's
  direction of 2026-12-07 accepts the hand-written sidebar as the interim
  realisation, and says the capability request "is not a commission to
  implement toolkit changes". It names no mechanism.
- **0.8.0 renders that structure exactly.** *Observed:* building Wayfinder
  against `main` gives output byte-identical to 0.7.1 apart from hashed assets,
  and the sidebar and prev/next middleware are unchanged.
- **Coverage is already checked.** Wayfinder's own `check-navigation` covers the
  navigation, so 0.8.0 can be qualified against the intended structure as it
  stands.
- **#463 is not ready.** It has no design decision (D6), is size L, and touches
  ADR-0004, ADR-0075 and ADR-0084. Adding it now would hold up a release whose
  other contents are nearly done.

Grouping is a real capability, as R-1 says, not a cosmetic one. It should be
the **first item of the next release**. **Decision needed now:** settle D6
(option C, or B first), so the design can start in parallel.

**What would change this recommendation:** a statement from Wayfinder (E5 or
the Architect) that it must drop the hand-written sidebar before qualification.

### 6.2 Final 0.8.0 list (proposed under R-1)

| Item | State at about 12:35 UTC | Note |
|---|---|---|
| #377 print and PDF (PR #462) | merged | Opt-in. Its defect is G1. |
| G1: print-route description cap and excluded sections (#474) | filed, 0.8.0 | Needed: the opt-in feature fails on Wayfinder. |
| #464 ADR-index bin (PR #471) | open, CI green | Qualified on Wayfinder. |
| #465 `when_status` (PR #470) **with G6 scope** | open | G6 goes as a comment on #465. Without it, Wayfinder cannot adopt the rule (D11). |
| #467 Kitty Variation doctrine (PR #469) | open | Settle the merge order with #470 (`vocabulary-core.mjs`, agent `draft` line). The open-packs companion issue is D7. |
| #472 ADR index regeneration | open | Regenerate again after ADR-0088 lands, or rely on the bot once it may open PRs (ruling section 4). |
| #466 package visibility (PR #468) | open, on hold | Ruling section 4: package visibility is a separate product decision. It is in the milestone but does not gate the code. |

**Defer from the 0.8.0 milestone:** #150, #262, #263, #265, #266, #278 and #280
(none started), and the new G2–G5 and G7–G11. #459 recovery comes after 0.8.0
(ruling section 4).

**Also authorised by ruling section 4, to be done before qualification:**

- narrowly scoped Actions permission for PR creation, and visible ADR-index
  failures (D13);
- a throwaway consumer qualification of token-only installation;
- a non-publishing release rehearsal.

### 6.3 R-2 qualification procedure

E6 owns the qualification. It runs against the release head, on the real
Wayfinder docsite:

1. **Pack the head.** Pack `src/` at the release head, and install it into a
   scratch copy of Wayfinder's `site/` (and, through the authorised throwaway,
   with a token only, from GitHub Packages).
2. **Default build.** It must succeed. Its output must equal 0.7.1's apart from
   hashed assets, or every difference is explained.
3. **Wayfinder's own checks.** `npm run validate`, `check:built-links` and
   `check:navigation` pass.
4. **ADR index.** `dockitty-adr-index --check` and `--check-ids` pass on
   Wayfinder's ADRs.
5. **The `verified` rule.** A charter with the scoped `when_status` rule passes
   Wayfinder's tree, and fails a seeded `active` knowledge page that has no
   `verified`.
6. **Print and PDF.** With `print: true` and `pdf: { sections: true }` and no
   exclusions, the build passes, and `dockitty-pdf` prints every published
   section (G1 fixed). Diagram-heavy sections may need `--timeout` until G2.
7. **Record the result.** Write the revisions and outcomes to this directory.
   Publication stays on hold (R-2) until this passes.
