# Doc Kitty: state, backlog and alignment (transfer section, 2026-12-12)

**Scope.** This is a read-only assessment of `spec-kitty/doc-kitty` against the
Wayfinder direction. It covers `main` at `1acc49f` (committed 2026-11-24), the
four open PRs, the open issues as of 2026-12-12, and Wayfinder at `5722e8f`. The
full record is `research/2026-12-12-doc-kitty-triage/README.md` on branch
`claude/doc-kitty-triage`. This section does not depend on it.

*Observed* means seen in code, CI or the tracker. *Claimed* means only in issue
or PR text.

## State at `1acc49f`

Doc Kitty is an Astro and Starlight toolkit, `@spec-kitty/doc-toolkit`, version
0.7.1. It turns a `docs/` tree that follows a convention into a site. The site
has a sitemap, RSS, `llms.txt`, a JSON agent API, an OKF export and an MCP
server over the published artifacts. Its content features include a glossary,
build-time Mermaid and PlantUML, Markua, reveal.js decks, Gherkin pages,
OpenAPI, and a packs reader pinned to a vendored Charter contract snapshot.

*Observed:* the toolkit has about 57k lines of source and 246 test files. The
nightly smoke run is green up to 2026-12-12.

**Stalled.** Nothing has merged since 2026-11-24. Three feature PRs are still
drafts, together about 27k changed lines:

| PR | What | State |
|---|---|---|
| #462 | Opt-in print layer, section and whole-site PDFs | CI green. Covers about 13 issues. Supersedes #405. Recommended to land first. |
| #455 | TOM evidence index (closes #401) | Blocked by SonarCloud. The operator has ruled the findings "reviewed" (*claimed*). |
| #459 | Paged hub listing (#342, #429) | Blocked on spec-kitty core #7854 (`consolidate`). |

The sub-processor work for #403 is *claimed* to sit on a branch, blocked on
spec-kitty core #7881. Two of the four streams of work are therefore blocked by
**development-tooling defects in core**, not by Doc Kitty.

**Release state.** The last release is 0.7.1, on 2026-11-11. *Observed:* `main`
holds 13 unreleased changelog fragments, including the sidebar child cap, the
packs reader, operating-model templates and `tom_classification`. Every consumer,
Wayfinder included, is pinned to 0.7.1. The 0.8.0 milestone holds the original 7
issues (#150, #262, #263, #265, #266, #278, #280), none started, plus #464–#467
(below).

## Backlog inflation

There are 144 open issues. Most were filed between 2026-11-16 and 2026-11-25 by
planning and review sessions. Two sub-agents checked every issue against the
code. Approximate breakdown:

| Class | Count | Issues |
|---|---:|---|
| Covered by an open PR | ~19 | print #378–#397 (in #462); #401 (#455); #342, #429, #452 (#459) |
| Done or duplicate | 4 | #421 (done on `main`, `e4ceb55`); #448 (probably fixed by #410, needs one test run); #460 duplicates #296; the determinism half of #449 has the same cause |
| Needs a decision first | ~14 | #281, #309, #311, #325, #350, #373, #404, #409, #428, #442–#444, #463 |
| Parked by their own terms | 3 | #104, #148, #384 |
| Work belongs in other repositories | 4 | #365–#368 (open-packs, events, charter and core upgrades) |
| Epics | 14 | #286, #318, #328, #340, #345, #351–#355, #377, #400 |
| Ready to build | ~86 | of which ~35 are S-sized review follow-ups |

**Other clean-ups.** Items 1 and 4 of #450 are done. #383 contradicts a ruling
that decks never go in a PDF. #442–#444 are questions for counsel. Five pairs
overlap and should be designed once:

- #264 and #343;
- #281, #344 and #310;
- #265 and #372;
- #356 and #364;
- #150 and #323–#325.

## Defects that affect authors (confirmed in code)

- **#295:** a consumer's `starlight.head` replaces the toolkit's head entries.
  Font preloads and the TOC pre-paint script are silently lost
  (`src/lib/config.ts:848`).
- **#299:** `AGENTS.md` lists six docs sections that do not exist, so agents are
  sent to missing folders.
- **#369 and #370:** Mermaid is unreadable in dark mode, and labels are clipped.
  A fix is *claimed* to exist on a mission branch, but there is no PR.
- **#407:** the roadmap is dated 2026-10-14 and says "0.1.0".
- **#296, #460 and #449:** flaky tests caused by an unfrozen clock
  (`generator-stamp.mjs:187`).

## Wayfinder needs, now tracked for 0.8.0

Each was filed from this triage by the dispatcher on 2026-12-12, on the
Architect's instruction. Evidence is cited at Wayfinder `5722e8f`.

| Need | Evidence | Issue |
|---|---|---|
| An ADR-index bin (Wayfinder calls an internal script by its path) | `CONTRIBUTING.md` L114–130; `docs-validate.yml` L67–68 | #464 (complements #356) |
| A charter rule "status X requires field Y", so `active` requires `verified` | ADR-0001 L105–112 and L211 | #465 |
| Decide, record and verify package visibility (October record says private; nothing since) | `docs/operations/repository-governance.md` L216–226 | #466 (Architect, needs org-owner access) |
| State the Kitty Variation as pack-ready doctrine (charter-trial gap G-3) | `docs/research/wayfinder-charter-proposal-trial.md` L172–173 | #467 (Doc Kitty side; the pack itself belongs in open-packs) |

**Caution.** Only #466 needs to gate 0.8.0. #464 is small. #465 needs a short
design. Publishing #467 in open-packs is outside this repository.

## Tensions and the Architect's ruling

There is no material conflict between Doc Kitty's guidance and Wayfinder's.
Three tensions were raised:

1. **The word "charter".** Doc Kitty's `_meta/charter.yaml` (ADR-0042) is a
   local governance file for the documentation convention. Wayfinder's
   **Charter** is the capability that decides which governance applies. Wayfinder
   ADR-0006 gives meaning to a domain responsibility, not to the component that
   uses the word. **Open.**
2. **Missions and Ops** (#345, ADR-0082). These would render legacy Core's
   mission-status model as pages. Wayfinder's decided vocabulary is
   Undertaking, with Mission as one candidate coordination arrangement.
   Recommendation: hold build slices #347–#349 (all P3). **Open.**
3. **Doc Kitty's role.** **Ruled (Architect, 2026-12-12): Doc Kitty is a
   general-purpose documentation toolkit**, not an ecosystem component in
   Wayfinder's logical architecture.

   *My scoping reading, not part of the ruling:*
   - Portal-style work that projects Spec Kitty-specific state stays only as
     generic, opt-in capability over a published contract. Otherwise it is
     re-scoped or moved to the repository that owns the state. This covers
     #345, #347–#349, #332, #350 and the design-only mission, QA and ticketing
     portals.
   - Generic work stays in scope: generated reference pages (#353), pack pages
     (#328) and ordinary docsite parity (#351).
   - Consumer upgrades (#354, #365–#368) are the consumers' work.

## Decisions still open (D4–D9)

| # | Decision | Options | Owner |
|---|---|---|---|
| D4 | Land #459 and the #403 work without spec-kitty `consolidate`? | (a) wait for core #7854 and #7881; (b) land from a reviewed, green branch with a recorded exception; (c) rebuild without the mission tooling | Operator |
| D5 | Release 0.8.0 | (a) cut now, or right after #462, and move the 7 unstarted milestone issues to 0.9.0; (b) hold for the milestone, now including #464–#467. Recommended: (a), gated only by #466. | Maintainers and Architect |
| D6 | #463 logical navigation groups | (A) a frontmatter `sidebar.group` key; (B) groups declared per section in `sections.yaml`, with a coverage gate; (C) a hybrid: groups declared in the registry, membership by selector or by frontmatter. The analysis on the issue favours C, or B first. | Doc Kitty maintainers |
| D7 | The convention pack | Doc Kitty states the convention (#467). Open-packs packages it and needs a companion issue there. Alternatively, keep it as Doc Kitty skills only. | Architect with open-packs |
| D8 | ADR-level gates on clusters | #325 feedback contract; #281 agent-surface sharding (with #310 and #344); #373 audience areas; #311 relative links plus `canonical` | Maintainers |
| D9 | #442–#444 | Legal wording of the TOM catalog and evidence index. They block nothing while #455 stays opt-in. | Counsel |

The "charter" term (D2) and the Missions and Ops hold (D3) stay with the
Architect, as above.

## Dependencies

- **spec-kitty core:**
  - #7854 and #7881, `consolidate` defects that block #459 and #403;
  - the mission-status contract asks #7627–#7629;
  - the CLI dump for #361.
- **Charter:** the packs contract (rc.2 is vendored), the publication of
  conformance cases (charter#559) and contract releases (charter#45). All
  *claimed*.
- **Open-packs:** fixtures for pack pages (#338 is unblocked), and the home for
  #467.
- **spec-kitty-design:** tokens for #104, stalled since 2026-09.

## Limits of the evidence

- There was no `node_modules`, so `pnpm test` and `tsc` were not run. Test
  health comes from CI only. The 55-error claim in #416 is unverified.
- The clone was shallow (50 commits).
- I could not read core, charter, open-packs or events. Every claim about them,
  including the state of #7854 and #7881, comes from doc-kitty issue and PR
  text.
- Issue verification was done by two sub-agents with file and line evidence. I
  spot-checked #295, #299, #421 and #463 only. The counts above are
  approximate.
- PR states are as of the triage, before any implementer work on #464–#467.
