# Discovery: publish the toolkit's own docs site

Research for open-kitty/doc-kitty#501, 2026-12-19. It is also posted on #501.

## Decisions

- **D1. ADR-0007 is amended, not obeyed.** ADR-0007 never decided to keep `docs/` unpublished.
  - It records a CI-efficiency split (path-scoped lanes, one `ci-ok`).
  - "`repo_docs` is not deployed" described the repository at the time.
  - The design says "not deployed (yet)" (`docs/architecture/ci-cd-pipeline.md`, change-surface map).
  - The ci-cd mission (`kitty-specs/ci-cd-pipeline-01M0N1DZ/spec.md`, C-004) only restates it, and says no decisions were deferred.
  - The efficiency principle stays. Only which groups are deployed changes. A new ADR records this (charter: amend via ADR).
- **D2. URL layout (Operator, 2026-12-19; redirects dropped in planning).**
  - The toolkit docs are at `/doc-kitty/`, and the example at `/doc-kitty/example/`.
  - The example's old URLs are not redirected. Links to them are updated or removed (Operator, planning).
- **D3. One install guide (Operator, 2026-12-19).**
  - `docs/guides/consumer-setup.md` is the only install guide.
  - `example/docs/guides/install.md` is removed (no redirect); the example links the toolkit guide.
  - `src/tests/install-guide.test.ts` is retargeted.
- **D4. Link policy.**
  - Source citations (`src/`, `kitty-specs/`, `research/`) link the repository.
  - Documentation is rendered on the site.
  - There is no blanket rewrite to GitHub links (Operator: no permanent GitHub-linking workaround).
- **D5. Unit of work: a Mission (Operator, 2026-12-19).** The work changes an ADR, CI, deploy, the URL layout and gates, and it changes the live site.

## Evidence

- **ADR-0007 origin.**
  - `af811b95` (2026-08-21), "Sweep decisions into ADRs".
  - `8511cf7e` reclassified the design to architecture.
  - Later edits: `2c014552`, `a98b9bd1`, `c89440eb`. None concerns publication.
- **#193** (the install guide for 0.4.0). Its acceptance said "built from or linking `docs/guides/consumer-setup.md`". The fix (changelog `2026-10-19-site-release-history-and-install-guide`) wrote a separate page instead. That is where the two guides diverged.
- **`docs/README.md`**: the tree "is written in the very convention it describes … so it is also a worked example."
- **Spike build.** Toolkit over `docs/`, config in [research/spike-astro.config.mjs](research/spike-astro.config.mjs). Run at `0c81994` with Astro 7.4.0.
  - Drafts on: 227 pages, exit 0.
  - Drafts off: fails, `resolveRelated: dangling related reference "architecture/ci-cd-pipeline"`. 41 pages in `docs/` are drafts, mostly in `plans/`.
  - Broken-link gate: 37 failures, listed in [research/spike-broken-links.txt](research/spike-broken-links.txt). Nearly all point out of `docs/` (`CHANGELOG.md`, `research/`, `kitty-specs/`, `src/`, `example/`, `AGENTS.md`).
  - Missing-section warnings for `api`, `operations`, `security`, `integrations`, `configuration` and `presentations` (#299).
  - Unreleased changelog fragments fail the schema, so they must be excluded (`exclude: ['changelog/unreleased']`, ADR-0070).
  - Not exercised: PlantUML/Mermaid build-render, the a11y gate, PDFs.

## Open questions (for plan)

- **Q1. Where does the toolkit site's Astro project live?** A new workspace package (e.g. `site/`) or the repository root? It needs a content config, the changelog loader and an `astro.config` with `base: '/doc-kitty'`.
- **Q2. Do both builds run in one deploy job, or in two jobs whose output is merged into one artifact?**
- **Q3. How are old example URLs redirected under the new base?** Options: the example's redirect machinery (ADR-0034, ADR-0071) emitting stubs at the old paths into the combined artifact, or a small generator. The collision rule (D2) must be enforced by a test.
- **Q4. Which other base-dependent assets of the example move?** The nightly smoke URLs, PDF `--base`, `assert:no-broken-links` base, the MCP corpus fixture `example/api/index.json` and `url-baseline.txt`.
- **Q5. Do `agents/**` and root `*.md` stay non-deployed?** Only what the toolkit site renders, such as `CHANGELOG.md`, should trigger a deploy.

## Related

- #299: sections match the tree. Folded in.
- #502: the old-org links in `install.md` go away with the page.
- #373: audience areas. Not a prerequisite.
- #355: repo-health epic. This mission is an "own docs" slice.

## Note at consolidation (2026-12-19)

The decision record planned and reviewed here as ADR-0092 landed as
**ADR-0093** (`docs/adr/0093-publish-the-toolkit-docs-site.md`): #509 took
0092 for the native skills first. Mentions of ADR-0092 in this mission's
planning and review records mean ADR-0093.
