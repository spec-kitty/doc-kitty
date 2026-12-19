# Mission Specification: Publish the toolkit's own docs site

**Mission Branch**: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`
**Created**: 2026-12-19
**Status**: Draft
**Input**: open-kitty/doc-kitty#501, "Doc Kitty's own guides (docs/guides, docs/ops) are not published". Operator direction (2026-12-19): publish Doc Kitty's actual operating documentation through its own documentation site. Do not add a permanent workaround that links to GitHub to accommodate an earlier decision. Do not depend on Operation Front Door.

## Background

`https://open-kitty.github.io/doc-kitty/` serves only the example site (`example/`). The toolkit's own documentation (`docs/`) can be read only from a checkout.

Research (recorded on #501, 2026-12-19):

- **ADR-0007 never decided to keep `docs/` unpublished.** It records a CI-efficiency split. "`repo_docs` is not deployed" described the repo when the ADR was written. The pipeline design says "not deployed (yet)". No ADR, spec or PR gives a reason against publishing.
- **The cost of not publishing.** #193 asked for a published install guide "built from or linking `docs/guides/consumer-setup.md`". It got a second, hand-written copy (`example/docs/guides/install.md`), which has since diverged: its prose says "It covers release 0.4.0", and it links the former `spec-kitty` org.
- **Feasibility.** A throwaway build of `docs/` with the toolkit, excluding `changelog/unreleased`, with drafts on, gave 227 pages and exit 0. Three problems remain:
  - With drafts off, the build fails on a published page whose `related` names a draft.
  - The link gate reports 37 broken links, nearly all pointing out of `docs/`.
  - `sections.yaml` registers 6 sections that have no folder (#299).

**Settled by the Operator (2026-12-19):**

- **URL layout.**
  - The toolkit docs are the site root (`/doc-kitty/`).
  - The example moves to `/doc-kitty/example/`.
  - The example's old URLs are **not** redirected (Operator, 2026-12-19, planning). Links that point at them are removed or updated instead.
- **Install guidance.** `docs/guides/consumer-setup.md` is the only install guide, and the example's `install.md` is retired.
- **ADR.** A new ADR amends ADR-0007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A consumer finds the toolkit's guides on the site (Priority: P1)

A first-time consumer arrives at `https://open-kitty.github.io/doc-kitty/` (from the organisation site, for example). They find the toolkit's own documentation, including how to install and adopt it, without cloning the repository.

**Why this priority**: This is the defect #501 reports, and the visible outcome.

**Independent Test**: Build the published artifact. Confirm that `/doc-kitty/guides/consumer-setup/`, `/doc-kitty/guides/adopting/` and `/doc-kitty/ops/releasing/` exist and that the root page is the toolkit docs hub.

**Acceptance Scenarios**:

1. **Given** a mainline build, **When** the Pages artifact is assembled, **Then** its root `index.html` is the rendered `docs/README.md`, and every published page of `docs/` is present under `/doc-kitty/`.
2. **Given** the toolkit docs site, **When** it is built with drafts off (the live setting), **Then** the build exits 0 and no draft page is emitted.
3. **Given** the toolkit docs site, **When** the broken-link gate runs over its output, **Then** it reports 0 broken links.

---

### User Story 2 - The example still works, at its new address (Priority: P2)

The example site keeps demonstrating the toolkit, now at `/doc-kitty/example/`. Links in this repository that pointed at the example's old URLs point at the new address or are removed.

**Why this priority**: Moving the example must not break the live demo, and no link this repository controls may point at a URL that no longer serves the example.

**Independent Test**: Build both sites into one artifact. Confirm that the example's pages exist under `/doc-kitty/example/`, and that no tracked file links an old example URL.

**Acceptance Scenarios**:

1. **Given** the combined artifact, **When** the example's existing gates run against it (artifacts, broken links, PDFs, changelog page), **Then** they pass with the example's base `/doc-kitty/example`.
2. **Given** the repository after the change, **When** tracked files are searched for links to the example's old URLs (`https://open-kitty.github.io/doc-kitty/<example route>`), **Then** none remains outside historical records. **And** the same search finds such a link when one is planted (positive control).

---

### User Story 3 - One install guide (Priority: P2)

A consumer who wants to install the toolkit finds exactly one install guide, and it is current.

**Why this priority**: The two diverging copies are the concrete harm of the old split.

**Independent Test**: Confirm that `example/docs/guides/install.md` no longer exists, that the example's pages link the toolkit's consumer setup guide instead, and that `install-guide.test.ts` pins `docs/guides/consumer-setup.md`.

**Acceptance Scenarios**:

1. **Given** the combined artifact, **When** a reader follows the example's install link (getting started, hub), **Then** it lands on `/doc-kitty/guides/consumer-setup/`.
2. **Given** a change that makes `consumer-setup.md` disagree with the consumption-test fixture or the package's declared requirements, **When** the unit tests run, **Then** `install-guide.test.ts` fails.

---

### User Story 4 - A docs change reaches the site (Priority: P3)

A maintainer merges a change that touches only `docs/**`. The live site updates, and the change was proven to build before merge.

**Why this priority**: Publishing without redeploying on docs changes would let the site go stale.

**Independent Test**: Run the change classifier on a `docs/**`-only diff. Confirm that the docs-site build lane runs in CI and that the deploy path gate selects a deploy.

**Acceptance Scenarios**:

1. **Given** a PR touching only `docs/**`, **When** CI classifies it, **Then** doc-sanity and the docs-site build run, and code-quality does not.
2. **Given** a mainline push touching only `docs/**`, **When** the deploy workflow runs, **Then** it builds and publishes.
3. **Given** a mainline push touching only `agents/**` or root `*.md` other than `CHANGELOG.md`, **When** the deploy workflow runs, **Then** it does not redeploy. This holds unless those files are rendered on the site.

### Edge Cases

- **Old example URLs.** The example and the toolkit docs share section names (`guides`, `adr`, `architecture`, `changelog`, …). After the move, an old example URL either serves a toolkit page or returns 404. No redirects are emitted (Operator decision). The ADR records this break.
- **Links out of `docs/`.**
  - Links to source (`src/`, `kitty-specs/`, `research/`) point at the source in the repository: they cite code, not documentation.
  - Documentation content is rendered on the site or moved into `docs/`. The repository changelog is rendered on the toolkit site.
  - No blanket rewrite turns `docs/` links into GitHub links.
- **Unreleased changelog fragments** are not pages: they are excluded from the site.
- **Drafts.** A published page must not name a draft in `related`. The validator should catch this before the build does.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Toolkit docs site | As a consumer, I want `docs/` built as a site at `/doc-kitty/` so that the toolkit's guides are readable without a checkout. | High | Open | [build] | no |
| FR-002 | Example relocated | As a visitor of the demo, I want the example built at `/doc-kitty/example/` in the same Pages artifact so that both sites are live. | High | Open | [build] | no |
| FR-003 | Old example links removed | As a maintainer, I want every link in tracked files that points at an old example URL updated to `/doc-kitty/example/…` or removed (historical records excepted) so that the repository does not send readers to URLs that no longer serve the example. | High | Open | [build] | no |
| FR-004 | One install guide | As a consumer, I want `consumer-setup.md` to be the only install guide, the example's `install.md` removed, the example's links to it pointed at the toolkit guide and its test retargeted, so that install guidance cannot diverge. | High | Open | [build] | no |
| FR-005 | Drafts-off build passes | As a maintainer, I want the toolkit docs site to build with drafts off, and a published page's `related` naming a draft to be caught by `validate:docs`, so that the live build cannot break on a draft link. | High | Open | [build] | no |
| FR-006 | Link policy applied | As a reader, I want every link in published `docs/` pages to resolve: on the site for documentation, in the repository for source. The broken-link gate must pass on the toolkit site. | High | Open | [build] | no |
| FR-007 | Sections match the tree | As a maintainer, I want `docs/_meta/sections.yaml` to register only sections that exist or are generated (#299) so that the build emits no missing-section warning. | Medium | Open | [build] | no |
| FR-008 | CI builds docs changes | As a contributor, I want a `docs/**` change to run the docs-site build lane (and `ci-ok` to aggregate it) so that a broken docs build cannot merge. | High | Open | [build] | no |
| FR-009 | Deploy on docs changes | As a maintainer, I want the deploy path gate to publish on `docs/**` changes so that the live site follows mainline. | High | Open | [build] | no |
| FR-010 | ADR amends ADR-0007 | As a future maintainer, I want an ADR that records `docs/` as deployed content, the URL layout, the link policy and the unredirected move of the example, and amends ADR-0007 and the CI/CD pipeline design, so that the change is not silent. | High | Open | [build] | no |
| FR-011 | Release history on the toolkit site | As a consumer, I want the repository changelog rendered on the toolkit site so that release history sits beside the install guide. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Path efficiency kept | A PR touching only `docs/**` runs 0 code-quality jobs and builds only the toolkit docs site, not the example. | Efficiency | High | Open |
| NFR-002 | One build definition per site | Each site's PR gate and deploy use the same build definition (ADR-0007 FR-015 kept), and the deploy job sets drafts off for both. | Reliability | High | Open |
| NFR-003 | Gates over published output | The drafts-off toolkit docs site output passes the broken-link gate with 0 failures. The site-generic artifact checks pass: `sitemap-index.xml`, `llms.txt`, `api/index.json` and `rss.xml` exist under base `/doc-kitty`, and no draft page is emitted. | Quality | High | Open |
| NFR-004 | Accessibility of the toolkit site | An axe smoke over the toolkit hub, one guide and one ADR page reports 0 serious or critical violations (charter target WCAG 2.2 AA). | Accessibility | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | No GitHub-link workaround | Links in `docs/` are not mass-rewritten to GitHub URLs to dodge the build. Only source citations link the repository. | Technical | High | Open |
| C-002 | No Front Door dependency | The mission does not depend on Operation Front Door's work. | Business | High | Open |
| C-003 | Outward actions confirmed | Push, PR, comment, deploy or Pages-settings changes need the Operator's confirmation. Pages settings are the Operator's. | Process | High | Open |
| C-004 | Amend via ADR | Changing the deployed-content rule is a new ADR, per the charter's amend-via-ADR rule. | Process | High | Open |
| C-005 | Coordinate overlaps | Changes overlapping #503 or the native-skills mission are routed through the Root Dispatcher. | Process | Medium | Open |

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After deploy, `https://open-kitty.github.io/doc-kitty/guides/consumer-setup/` returns 200 and `/doc-kitty/` is the toolkit docs hub. — [build] · no-op passable: no
- **SC-002**: After deploy, `https://open-kitty.github.io/doc-kitty/example/` serves the example hub, and no tracked file outside historical records links an old example URL. — [build] · no-op passable: no
- **SC-003**: The repository has exactly one install guide (`docs/guides/consumer-setup.md`), pinned by a test that fails when it drifts. — [build] · no-op passable: no
- **SC-004**: The toolkit docs build with drafts off exits 0, and the broken-link gate reports 0 failures on it. — [build] · no-op passable: no

## Assumptions

- GitHub Pages serves one artifact per repository, so both sites ship in one artifact.
- The organisation site's link to `/doc-kitty/` will land on the toolkit docs, as intended. Updating any deep links it has into the example belongs to the organisation site's owners.

## Out of Scope

- Audience areas (Use / Build) for the sidebar and search (#373). They are adopted when that toolkit feature lands.
- The remaining old-org links outside the retired `install.md` (#502), except those on pages this mission touches.
- Per-PR preview deployments.
