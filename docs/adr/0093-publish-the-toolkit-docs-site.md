---
title: "ADR-0093: Publish the toolkit's own docs site"
description: The toolkit's own docs/ tree is deployed at /doc-kitty/ and the example moves to /doc-kitty/example/, without redirects. Amends ADR-0007's deployed-content split.
doc_status: active
updated: 2026-12-19T00:00:00Z
type: ADR
kind: ADR
authors:
  - process:claude-code
related:
  - adr/0007-ci-cd-path-scoped-lanes
  - architecture/ci-cd-pipeline
  - guides/consumer-setup
---

# ADR-0093: Publish the toolkit's own docs site

## Status

Proposed (2026-12-19).

Amends [ADR-0007](./0007-ci-cd-path-scoped-lanes.md) and the CI/CD mission that built it (`kitty-specs/ci-cd-pipeline-01M0N1DZ`). These statements no longer hold:

- ADR-0007 Decision: "`repo_docs` is not deployed, so it runs sanity checks only."
- ADR-0007 Context: "a code-only change must not trigger the documentation build". A code change now builds the toolkit site too, because toolkit code can break it.
- CI/CD mission NFR-001: a `repo_docs`-only PR runs no Astro build. It now builds the toolkit site.
- CI/CD mission C-004 and FR-014: `repo_docs` is not deployed, and a `repo_docs`-only merge does not redeploy. Both are reversed. The undeployed split moves to the new `repo_meta` group.

ADR-0007's other decisions stand: path-scoped lanes, one `ci-ok` check, and deploys from `main` only. Its decision text is unchanged; its Status section points here.

## Context

`https://open-kitty.github.io/doc-kitty/` serves only the example site. The toolkit's own documentation in `docs/` is readable only from a checkout. That includes the install, adoption and release guides. A first-time consumer who arrives from the organisation site cannot find them.

ADR-0007 did not decide to keep `docs/` unpublished.

- **It records a CI efficiency split.** "`repo_docs` is not deployed" described the repository in August 2026, when only `example/` was deployed. The pipeline design said "not deployed (yet)".
- **Nothing since gives a reason against publishing.** The CI/CD mission restated the split as a constraint and deferred no decision.
- **`docs/README.md` describes the tree as written in the convention it documents.** It is "also a worked example".

Not publishing had a cost. #193 asked for a published install guide "built from or linking `docs/guides/consumer-setup.md`". It got a second, hand-written page in the example (`example/docs/guides/install.md`), and the two guides diverged.

A trial build of `docs/` with the toolkit produced 227 pages. It also found three things to fix before publishing:

- a published page lists a draft in `related`;
- 37 links leave `docs/`;
- six registered sections have no folder.

## Decision

1. **`docs/` is deployed content.** A `site/` workspace package builds it with the toolkit at base `/doc-kitty`. Unreleased changelog fragments are excluded.
2. **The example moves to base `/doc-kitty/example`.**
   - Both sites ship in one GitHub Pages artifact, since Pages serves one artifact per repository.
   - Every gate builds and checks the example at its new base, so the PR gate checks what ships.
3. **Old example URLs are not redirected.**
   - An old URL either serves a toolkit page at the same path or returns 404.
   - Links in this repository that point at old example URLs are updated or removed. Historical records (ADRs, dated changelog pages, mission specs) are exempt.
4. **Lanes.** `repo_docs` changes, and `CHANGELOG.md`, which the site renders, build the toolkit site in CI and redeploy on `main`. `agents/**` and the other root Markdown files stay sanity-only.
5. **Link policy for published `docs/` pages.**
   - A link to source (`src/`, `kitty-specs/`, `research/`, `AGENTS.md`) cites the file in the repository.
   - A link to documentation resolves on a published site.
   - No blanket rewrite turns `docs/` links into repository links.
6. **One install guide.** `docs/guides/consumer-setup.md` is the only install guide. The example links it and keeps no copy.

## Consequences

### Positive

- Consumers can read the install, adoption and release guides on the web.
- The install guide has one source, and a test pins it.
- The toolkit's own docs become a second deployed adopter of the toolkit, built under the same gates as the example.

### Negative

- Live example URLs change.
  - Bookmarks and outside links into the example break: the organisation site's deep links, for example.
  - The Root Dispatcher tells that site's owners.
- A `docs/**` or `CHANGELOG.md` change now costs real CI time, although it is still path-scoped: no example build and no code checks. The `build-site` lane starts the PlantUML service, installs Chromium, builds the site twice (drafts on, so the gates see every page, then drafts off, as it ships), and runs its gates. The `site-a11y` lane then pulls the Playwright container and installs again. The Operator chose to keep both builds (2026-12-19).

### Risks

- Accepted ADRs and dated changelog pages are immutable. Broken links inside them need a ruling before any edit.
- The two builds could emit the same path. The deploy step fails when the toolkit site emits an `example/` route.
- The toolkit site's PDFs are printed and checked only in the deploy job, not on a pull request; the PR `pdf` lane covers the example. A print failure there fails the deploy of both sites. Adding the site to the PR `pdf` lane is a follow-up.

### Operator rulings recorded with this decision (2026-12-19)

- Draft pages in `docs/` are triaged and promoted when they are current, rather than published as drafts.
- Link-only maintenance is allowed in accepted ADRs 0013, 0023, 0026 and 0030, and in the dated changelog pages of 2026-08-22: only link targets change, never the text.
- ADR-0081's frontmatter `doc_status` moves from draft to active, so the page publishes. Its `## Status` section is unchanged.
- A prose link in `docs/adr/README.md`, outside the generated table, points at the ADR template in the repository.
- ADR-0007's Status section gains one line pointing to this ADR.
- Old example URLs are not redirected.

## Alternatives considered

### Link `docs/` pages from the example to GitHub

Rejected by the Operator. It keeps a permanent workaround to fit an earlier decision that never meant to exclude `docs/`.

### Toolkit docs under a sub-path, the example at the root

Rejected. Visitors would keep landing on a demo instead of the toolkit's documentation.

### Redirect stubs from every old example URL

Rejected by the Operator. The example is a demonstration, and links within this repository are updated instead.

## References

- [ADR-0007: Path-scoped CI/CD lanes](./0007-ci-cd-path-scoped-lanes.md)
- [CI/CD Pipeline](../architecture/ci-cd-pipeline.md)
- [Consumer setup](../guides/consumer-setup.md)
- Issue open-kitty/doc-kitty#501 and its research comment of 2026-12-19
