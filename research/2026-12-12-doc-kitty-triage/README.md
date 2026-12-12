# Doc Kitty triage: state, backlog and alignment with Wayfinder (2026-12-12)

This is a read-only assessment. It was commissioned by the Wayfinder dispatcher
for the Architect. It ranks Doc Kitty's outstanding work and recommends what to do
next. It changes no issue, PR, ADR or code. Nothing here is a decision. The
decisions it needs are listed in [section 7](#7-decisions-for-the-architect-and-maintainers).

**Labels used below.** *Observed* means it was seen in the code, in CI or on the
tracker at the revisions listed here. *Claimed* means it is only in issue or PR
text. *Direction* means intended architecture or a ruling, which is not the same
as current behaviour.

## Revisions assessed

| Source | Revision | Notes |
|---|---|---|
| `spec-kitty/doc-kitty` `main` | `1acc49f` (committed 2026-11-24) | Toolkit `@spec-kitty/doc-toolkit` 0.7.1. Nightly smoke is green at this commit up to 2026-12-12. |
| `spec-kitty/wayfinder` `main` | `5722e8f` | Read from an anonymous clone. Wayfinder pins toolkit 0.7.1. |
| PR #462 (print/PDF, v2) | head `b1f31eb`, base `1acc49f` | Draft. All checks green. |
| PR #405 (print/PDF, v1) | head `262c46c`, base `e3849d8` | Draft. Superseded by #462. `consumption-test` fails. |
| PR #455 (TOM evidence index) | head `ad2a796`, base `1acc49f` | Draft. SonarCloud fails. Other checks green. |
| PR #459 (paged hub listing) | head `400885f`, base `1acc49f` | Draft, marked BLOCKED (see 4.3). Checks green. |
| Tracker snapshot | 2026-12-12 | 144 open issues and 4 open PRs. Milestone 0.8.0 has 7 open and 0 closed. |

**Method.** I read the repository guidance (`AGENTS.md`, `README.md`, the roadmap
and the ADRs). I read Wayfinder's `README.md` and `AGENTS.md`, plus every
Wayfinder page that names Doc Kitty. Two sub-agents checked all 144 issue bodies
against the code on `main` and gave file and line evidence. I spot-checked
#295, #299, #421 and #463 myself.

**Limits.** There was no `node_modules`, so I could not run `pnpm test` or
`tsc`. Test health comes from CI only. The clone is shallow (50 commits). I
could not read `spec-kitty/spec-kitty`, `-charter`, `-open-packs` or `-events`,
so claims about those repositories are *claimed*, not verified.

## 1. Summary

- **Healthy and capable, but stalled.** *Observed:* `main` is green, with about
  57k lines of toolkit source and 246 test files. It does more than its README
  promises: a Starlight preset, a metadata contract, a section registry and
  charter, glossary, diagrams, decks, Gherkin pages, OpenAPI, OKF export, an
  agent API, an MCP server and a packs reader. Nothing has merged since
  2026-11-24. Three feature PRs, about 27k changed lines in total, sit in draft.
  Two of them are blocked by **upstream Spec Kitty tooling defects**
  (spec-kitty#7854 and #7881, `consolidate`), not by any problem in Doc Kitty.
- **The last release is 0.7.1 (2026-11-11).** *Observed:* `main` holds 13
  unreleased changelog fragments, including the sidebar child cap, the packs
  reader, operating-model templates and `tom_classification`. Wayfinder and
  every other consumer are still on 0.7.1. Shipping a release is the cheapest
  improvement on offer.
- **The backlog is inflated.** *Observed:* 144 open issues, most of them filed
  between 2026-11-16 and 2026-11-25 by planning and review sessions. 18 of them
  are print/PDF stories and tasks, most of which #462 already delivers. At least one is
  done on `main` (#421). #296 and #460 duplicate each other, and part of #449 shares their cause. Three
  are legal questions for counsel (#442–#444). About 35 are small P3 follow-ups
  from reviews.
- **Wayfinder treats Doc Kitty as a convention and a tool, not an architectural
  component.** *Observed:* no Wayfinder architecture page places Doc Kitty.
  Wayfinder uses it as a consumer, and that use produced the only external
  capability request (#463, logical navigation groups). It also exposes a few
  gaps that have no issue yet (section 5).
- **No material conflict between repository guidance and Wayfinder guidance.**
  There are three *tensions* the Architect should rule on (section 6): the
  word "charter", the legacy "Missions and Ops" model, and Doc Kitty's place in
  the intended architecture.

## 2. What Doc Kitty does today (observed)

| Area | Capability on `main` | Main limitation |
|---|---|---|
| Convention and metadata | README-as-index, required frontmatter, `type` derived from `sections.yaml`, vocabulary override, `_meta/charter.yaml` (ADR-0042). Validator bins: `dockitty-validate-frontmatter` and `dockitty-check-links`. | A charter cannot **add** types or kinds, only aliases and forbidden values (#278; `effective-charter.mjs:52-57`). |
| Navigation | A generated sidebar from the registry, carriers, collapsed TOC, a child cap for large hubs (ADR-0084). | Groups follow folders only. Sub-folders always sort last. A hand-written sidebar loses all shaping (#463; confirmed in code). There is no paged hub yet (PR #459). |
| Agent surfaces | `llms.txt`, `api/index.json` and per-page JSON with HATEOAS links, OKF export, MCP server over published artifacts (ADR-0073). | MCP is still `private`, 0.0.0 and unpublished (#408). No `llms.txt` preamble (#265). Absolute URLs only (#311). Will not scale past a few thousand pages (#281). |
| Rich content | Glossary (Contextive), Mermaid and PlantUML at build time, Markua, reveal.js decks, Gherkin pages and results, OpenAPI, citations. | Mermaid is unreadable in dark mode and labels are clipped (#369, #370; a fix is *claimed* to exist on a mission branch, but there is no PR). |
| Ecosystem readers | Packs reader pinned to a vendored Charter contract snapshot (ADR-0079, `dockitty-read-pack`). Producer registry and generated-section contract (ADR-0083, ADR-0087). | No pack pages yet (#338 is unblocked). The mission reader is designed (ADR-0082) but not built. |
| Authoring aids | `dockitty-scaffold`, `dockitty-new-doc`, operating-model preset, four skills in `agents/`. | Argument handling (#450, #457). The preset writes no section indexes and creates a duplicate runbook (#451). The skills are "to be recast as doctrine later" (`AGENTS.md`). |
| Output | Static site, RSS, sitemap. | No print or PDF output on `main`. PR #462 adds it, opt-in. |

**Confirmed defects that affect authors today.**

- **#295:** a consumer's `starlight.head` replaces the toolkit's head entries, so
  the font preloads and the TOC pre-paint script are lost (`src/lib/config.ts:848`
  and the spread of `overrides` after it).
- **#299:** `AGENTS.md` lists `api/`, `configuration/`, `integrations/`,
  `security/`, `operations/` and `presentations/` sections that do not exist.
  The repository has `ops/`. Agents writing docs here are sent to folders that
  don't exist.
- **#407:** the roadmap is dated 2026-10-14, says "0.1.0" and does not mention
  the November epics.

## 3. Backlog hygiene: items to close, fold or park

These are housekeeping actions on the tracker. I made none of them. Each needs a
maintainer.

| Action | Issues | Evidence |
|---|---|---|
| Close as done | #421 | `docs/guides/consumer-setup.md:2001-2006` documents the repository-root rule. Landed in `e4ceb55` (#425). |
| Close as done after one verification run | #448 | Bin modes are guarded (`bin-file-mode.test.ts`). The stamp carry-over landed in `3488ba1` (#410), the day before the issue was filed. Check: `pnpm test && git status --porcelain`. |
| Fold duplicates | #460 into #296, and the determinism half of #449 into the same fix | Same root cause: `makeStamp` defaults `now = new Date()` (`generator-stamp.mjs:187`). Freeze the clock in one PR. |
| Trim to what is still open | #450 | Items 1 and 4 are done on `main` (`0ed9e90`). Items 2, 3 and 5 remain. |
| Close when #462 lands | #405 (PR), #379, #380, #382, #385, #387, #388, #391, #392–#397 | Covered by #462. Keep #378, #386, #389 and #390 open only for their residue (tabs; client-mode diagrams in dark mode, through #369). |
| Re-scope | #383 | Its "deck PDFs" criterion contradicts the 2026-11-20 ruling on #377 that decks never go in a PDF. |
| Park, by their own terms | #148 (Sätteri), #384 (PDF/UA spike), #104 (design tokens, blocked in spec-kitty-design since 2026-09) | Not stale in substance. They just should not compete for attention. |
| Route out of engineering | #442, #443, #444 | Questions for counsel. They block nothing while #455 keeps the index opt-in. |
| Work lands in other repositories | #365, #366, #367 (partly done), #368 | The consumer upgrades happen in open-packs, events, charter and core. Here they only clutter the tracker. Consider keeping one tracking issue. |

**Overlaps to design once, not twice.**

- #264 and #343: one card-grid hub component.
- #281, #344 and #310: one sharding decision for the agent surfaces.
- #265 and #372: one "version stance" mechanism for the banner and the
  `llms.txt` preamble.
- #356 and #364: reuse `duplicateAdrIds`.
- #150, #323, #324 and #325: the feedback contract comes first.

## 4. Open PRs

### 4.1 Recommended landing order

1. **#462, print and PDF (supersedes #405).** CI is green on `1acc49f`. It is
   opt-in, so default consumer builds stay byte-identical (the SC-004 gate). It
   closes about 13 issues. Its open points are operator calls (MEDIUM-1 on the
   scaffold default; when the `pdf` lane joins `ci-ok`) and accepting ADR-0081
   after the merge. None of them block the merge.
2. **#455, TOM evidence index.** The blocker is SonarCloud. The operator has
   already ruled "mark the `export-okf` findings reviewed" (*claimed*, from the
   PR thread). Rebase it on #462. The shared files are `config.ts`,
   `served-surfaces.ts`, `assert-build-artifacts.mjs` and the bin lists. Landing
   it unblocks #456, #457 (which needs its path helper), #461 and #404.
3. **#459, paged hub listing.** It is blocked until spec-kitty#7854 is fixed and
   will be rebuilt anyway. Land it last, so that one fresh MCP-corpus mint covers
   `_links.tomAnnex` (this closes #452). Fold #434 into it, because #459
   rewrites `Hub.astro`.

Outside these PRs, the #403 sub-processor work is *claimed* to sit on a pushed
branch (`feat/403…`). It is blocked by spec-kitty#7881, and #461 follows it.

### 4.2 Size and process (observed, offered as a question rather than a verdict)

Each feature PR changes 7.6k to 10.7k lines in 109 to 269 files, and each comes
from one Spec Kitty mission. All three are still drafts after 17 days or more.
Two are blocked by defects in the **development tooling's** merge step
(`consolidate`), not by the product. Wayfinder's *purpose before proxy*
directive (DIRECTIVE_056) applies here. When the workflow's own artifacts
(consolidated lanes, ADR acceptance records, review passes) gate shipping a
reviewed and green change, the proxy is costing the purpose. Whether these PRs
may land without `consolidate` is the operator's call, and the operator has so
far declined. I flag it because it is the main cause of the stall.

### 4.3 Release

**Recommendation:** cut **0.8.0** from `main` now, or right after #462. It
would carry the 13 unreleased fragments. Wayfinder and the other kittified
repositories cannot pick up the child cap, the packs reader or the
operating-model templates until a release exists. The 0.8.0 milestone holds 7
issues (#150, #262, #263, #265, #266, #278, #280), none started. I suggest
moving them to 0.9.0 rather than holding the release for them.

## 5. Ecosystem dependencies

| Depends on | For | State |
|---|---|---|
| **Charter** (`spec-kitty-charter`) | The packs-contract snapshot (ADR-0079): `file-kinds.yaml`, schemas, conformance cases. | Pinned to `contract-packs-v0.1.0-rc.2`. The conformance cases are transcribed from Java tests until charter#559 publishes them. Versioned releases wait on charter#45 (*claimed*). |
| **Open-Packs** | Fixtures and the corpus for pack pages (#338 and up). The consumer upgrade (#365). | #338 is unblocked. Open-packs is still on toolkit 0.3.0 (*claimed*). |
| **spec-kitty core** | The mission-status contract (ADR-0082; asks #7627–#7629). The CLI dump for the CLI reference (#361). The docs-parity epic (#351). `consolidate` fixes #7854 and #7881. | Core is the legacy line (rc9). Under Wayfinder ADR-0004, Core adapts to the *intended* Charter and Events contracts. |
| **Events** | Event-type catalog (#363). Upgrade (#366). | Low urgency. |
| **spec-kitty-design** | Design tokens (#104). | Stalled since 2026-09. |
| **Wayfinder (as a consumer)** | Logical navigation groups (#463). | Uses a hand-written sidebar and its own coverage check as an interim measure. |

**Wayfinder needs with no Doc Kitty issue yet (observed in Wayfinder).**

1. **An ADR index bin.** Wayfinder calls
   `node_modules/@spec-kitty/doc-toolkit/scripts/generate-adr-index.mjs` by path
   (`CONTRIBUTING.md`: "The ADR index has no `dockitty-*` command"). Publishing
   `dockitty-adr-index` with `--check` and `--check-ids` is small and fits with
   #356.
2. **A gate that ties a status to a field.** Wayfinder ADR-0001, Negative: "Doc
   Kitty does not check that an `active` page carries a human `verified` entry".
   A generic charter rule, "status X requires field Y", would serve every
   consumer with an approval model, without Doc Kitty taking on Wayfinder's
   authority semantics.
3. **Package visibility.** Wayfinder's governance page says it never verified
   whether the GitHub Packages package is public. Each consumer needs a token to
   install it. The maintainers should document the visibility decision (or
   publish to npm) as part of #408 and the release.
4. **The convention as a pack.** The Wayfinder charter trial found "G-3. Nothing
   encodes the Doc Kitty convention. `common-docs` encodes the base convention,
   not the Kitty Variation" (`docs/research/wayfinder-charter-proposal-trial.md`).
   Doc Kitty's `agents/` skills are marked for recasting as doctrine. A Doc Kitty
   pack in open-packs would close G-3. It crosses repositories, so it needs a
   decision (section 7).

## 6. Alignment with the Wayfinder direction

*Direction* (Wayfinder `strategic-direction.md`, ADR-0004 and ADR-0006):
Charter first, maturity before automation, integration soon. A component owns
its technical contract, and a domain responsibility owns the meaning.

**Aligned.**

- The packs and charter readers are anti-corruption layers over a *published,
  pinned contract*. They import no Spec Kitty code and call no service at build
  time (ADR-0079 and ADR-0042). That is "coordinate through contracts", and
  Doc Kitty is "independently buildable".
- **Pack pages (#328, #338) serve "Charter first" directly.** They make the
  guidance Charter selects readable by people and agents. Of all the epics, this
  one fits the current direction best.
- The producer registry and the generated-section contract (ADR-0083 and
  ADR-0087) state provenance and drift explicitly. That matches Wayfinder's
  rule that provenance and authority are separate from presentation.

**Tensions for the Architect to rule on. None is a halt-worthy conflict.**

1. **The word "charter".** Doc Kitty's `_meta/charter.yaml` (ADR-0042, "the
   documentation charter") is a local, self-contained governance file for
   vocabulary, statuses, required fields and sections. In Wayfinder, **Charter**
   is the capability that decides which guidance and governance apply, and the
   *service* is authoritative. Doc Kitty's term came first, but under ADR-0006 a
   component should not redefine a shared domain meaning. Options: rename the
   file to something like `_meta/convention.yaml` (with a deprecation alias);
   keep it and state the scope explicitly; or plan for Charter to supply it.
2. **"Missions and Ops" (#345, ADR-0082, #347–#349).** These would render
   legacy Core's mission-status model as pages. Wayfinder's decided vocabulary
   now has **Undertaking**, with Mission as one *candidate* coordination
   arrangement, alongside the Governed Operation. Under ADR-0006, consuming
   Core's *technical* contract is legitimate. Building pages, hubs and an Op
   ledger around it now risks **historical calcification**: committing a
   presentation layer to semantics the successor architecture is revising.
   **Recommendation:** hold the build slices (they are all P3) until Core's
   successor contract direction is clearer. Keep ADR-0082 as the boundary
   pattern.
3. **Doc Kitty's place in the architecture.** Wayfinder names Doc Kitty only as
   the convention it follows and the toolkit it validates with. Doc Kitty's own
   epics push toward a "repository portal" for kittified repositories (missions,
   QA, ticketing, the active charter hub #332, roadmap pages from the tracker
   #350). That is a knowledge-projection role for the ecosystem, which Wayfinder
   neither assigns nor rules out. The Architect should decide whether Doc Kitty
   is (a) a domain-agnostic documentation toolkit that the ecosystem consumes,
   or (b) an ecosystem component with responsibilities in Wayfinder's logical
   architecture. The answer decides whether #345, #350, #351 and #354 belong
   in this repository.

   **Ruled (Architect, 2026-12-12, relayed by the Wayfinder dispatcher):** Doc
   Kitty is a **general-purpose documentation toolkit**, option (a). It is not
   an ecosystem component with responsibilities in Wayfinder's logical
   architecture. What follows for scope is this record's reading, not part of
   the ruling:
   - Portal-style work that projects Spec Kitty-specific state is in scope only
     as a generic, opt-in capability over a published contract, never as an
     ecosystem responsibility. That covers Missions and Ops (#345, #347–#349),
     the active charter hub (#332), roadmap pages from the tracker (#350) and
     the design-only mission, QA and ticketing portals.
   - Each of these should be re-scoped to its domain-agnostic core, or moved to
     the repository that owns the projected state. That decision is the
     maintainers'.
   - Generic work stays in scope: generated reference pages (#353), packs as
     generic pack pages (#328), and core-parity items that are ordinary docsite
     features (#351).
   - Consumer upgrades (#354, #365–#368) are work in the consumers'
     repositories.

## 7. Decisions for the Architect and maintainers

| # | Decision | Owner | Why now |
|---|---|---|---|
| D1 | Doc Kitty's role: a domain-agnostic toolkit or an ecosystem component (6.3) | Architect | **Ruled 2026-12-12: a general-purpose documentation toolkit** (see 6.3). Re-scoping the portal-style issues is now for the maintainers. |
| D2 | The "charter" term collision (6.1) | Architect (semantic authority), then the maintainers | Cheap now, expensive after more consumers adopt `charter.yaml`. |
| D3 | Hold or continue the Missions and Ops build (6.2) | Architect | Avoids building on legacy semantics. |
| D4 | Whether #459 and #403 may land without spec-kitty `consolidate` (4.2) | Operator | This is what keeps `main` stalled. |
| D5 | Cut 0.8.0 now, and move the 0.8.0 milestone issues (4.3) | Maintainers | Consumers are stuck on 0.7.1. |
| D6 | #463 navigation groups: option B (registry groups) or C (hybrid). The analysis is on the issue. | Doc Kitty maintainers (per the Architect's 2026-12-07 direction) | Wayfinder runs on an interim hand-written sidebar. |
| D7 | A Doc Kitty convention pack in open-packs (5, item 4) | Architect with the open-packs maintainers | Closes Wayfinder charter-trial gap G-3. |
| D8 | #325 feedback contract; #281 agent-surface sharding; #373 audience areas; #311 relative links | Maintainers (ADR-level) | Each gates a cluster of issues (3). |
| D9 | #442–#444 | Counsel | Not engineering. |

### 7.1 Follow-up: Wayfinder needs added to the 0.8.0 release set (2026-12-12)

The Architect directed, through the dispatcher, that the four Wayfinder needs in
section 5 join the 0.8.0 release set. Each was to get a doc-kitty issue where
none existed. Tracker check, 2026-12-12, open and closed issues:

| Need | Already tracked? | Status |
|---|---|---|
| ADR-index bin | Partly. #356 asks for an exported duplicate-id check, not the index generator as a bin. | Filed as #464 from [`issue-drafts/1-adr-index-bin.md`](./issue-drafts/1-adr-index-bin.md) |
| `active` requires `verified` | No. #279 renders `verified` but does not gate it. | Filed as #465 from [`issue-drafts/2-status-requires-field.md`](./issue-drafts/2-status-requires-field.md) |
| Package visibility | No. Registry chosen in #108. Visibility recorded as private in #109, and never confirmed after. | Filed as #466 from [`issue-drafts/3-package-visibility.md`](./issue-drafts/3-package-visibility.md) |
| Convention pack | No. | Filed as #467 from [`issue-drafts/4-convention-pack.md`](./issue-drafts/4-convention-pack.md). The pack belongs in open-packs. Its content (the convention's statement) belongs to Doc Kitty. |

This session's permission policy refused to file the issues. The dispatcher,
holding the Architect's direct instruction, filed the drafts verbatim on
2026-12-12 as #464–#467 (milestone 0.8.0). #466 needs org-owner access and went
to the Architect.

**Release-gating caution.** Section 4.3 recommends not holding 0.8.0 for
unstarted work. Of the four, the visibility decision is small and should gate
the release. The ADR-index bin is S. The status-requires-field rule is S to M
and needs a short design. Publishing the pack in open-packs is outside this
repository and should not gate the toolkit release.

## 8. Prioritised recommendations

Ranked by value to authors and consumers per unit of effort. Items in P0–P2 are
bounded: each is one PR with a clear end.

**P0: unblock and ship (days)**

1. Land #462, then cut **0.8.0** (D5). Close the covered print issues and #405.
2. Clear #455's Sonar gate as already ruled, then land it.
3. Tracker hygiene from section 3: close #421, fold #460 and #449, trim #450,
   re-scope #383, park #104, #148 and #384, and route #442–#444 to counsel.

**P1: confirmed author-facing defects (each S)**

4. #295: merge a consumer's `starlight.head` with the toolkit's entries, and add
   one build test.
5. #299 and #407: make `AGENTS.md` and the roadmap match the tree and the
   tracker.
6. The flaky-test clock freeze (#296, #460, #449 determinism), and the #448
   verification with a clean-tree assertion after `pnpm test`.
7. #369 and #370: find the mission-branch Mermaid fix and land it, or rebuild it.
   Readers in dark mode cannot read the diagrams.

**P2: small capability gains with broad reach (each S to M)**

8. #265: an `llms.txt` preamble (P1 on the tracker), designed together with #372
   (version banner).
9. #278: `types.add` and `kinds.add` in the charter.
10. Publish ADR-index and duplicate-id bins (#356, and the Wayfinder need in
    section 5, item 1).
11. #451 and the rest of #450: fix the operating-model preset and the argument
    handling in scaffold and new-doc.
12. #150, documentation half: document the zero-code `editLink` path now. Leave
    the rest of feedback until D8/#325.
13. #262 and #266: nested personas and a `docsDir` outside the site. Mostly
    fixtures and docs; core's layout needs them.
14. #408: publish the MCP server, together with the package-visibility decision.

**P3: epics, once their decision is made**

15. #463 navigation groups (after D6). This is the one external consumer request,
    and Wayfinder has offered its tree for testing.
16. #338, then #339, #331 and #332: pack pages (fits "Charter first"; depends on
    charter contract releases).
17. #279 and #280: render `sources` and `verified` on the page, and carry
    extension metadata. Together with the status-requires-field gate (section 5,
    item 2), this makes provenance and approval visible to readers.
18. Bundles of review follow-ups (measures #435, #436 and #438–#441; packs #419,
    #420, #422 and #424; sidebar cap #427 and #431–#433), each taken as one PR
    when it is next in the area. Not before.

**Defer:** Missions and Ops (#347–#349, pending D3), page feedback beyond #150
(pending #325), the PDF polish and spike (#383, #384), roadmap pages from the
tracker (#350), and the remaining TOM federation work (#404, pending counsel).

## Appendix: issue status at a glance

| Status | Count (approx.) | Examples |
|---|---:|---|
| Covered by an open PR | 19 | print #378–#397 (#462); #401 (#455); #342, #429 and #452 (#459) |
| Done or duplicate (close or fold) | 4 | #421, #448 (pending a check), #460, half of #449 |
| Needs a decision first | 14 | #281, #309, #311, #325, #350, #373, #404, #409, #428, #442–#444, #463 |
| Parked by its own terms | 3 | #104, #148, #384 |
| Work lands in another repository | 4 | #365–#368 |
| Epics (trackers) | 14 | #286, #318, #328, #340, #345, #351–#355, #377, #400 |
| Still relevant, ready to build | about 86 | the rest; S or M review follow-ups make up about 35 |

The per-issue evidence (status, dependencies, size, file and line references)
was produced by the two verification passes described under Method. It is
summarised in sections 3 to 8 and was not copied in full.
