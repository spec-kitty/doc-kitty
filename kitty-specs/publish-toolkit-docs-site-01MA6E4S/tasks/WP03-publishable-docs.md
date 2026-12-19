---
work_package_id: WP03
title: Make docs/ publishable (drafts, links, sections)
dependencies:
- WP02
requirement_refs:
- FR-005
- FR-006
- FR-007
- C-001
- NFR-003
- SC-004
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-publish-toolkit-docs-site-01MA6E4S
base_commit: 19a65aaff7f9f3d3786c5b0b6dc3b887fddcf0b3
created_at: '2026-12-19T07:19:12.201442+00:00'
subtasks:
- T010
- T011
- T012
- T013
- T014
- T015
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent:
- src/tests/validate-frontmatter-related-draft.test.ts
execution_mode: code_change
owned_files:
- docs/_meta/sections.yaml
- docs/README.md
- docs/context/convention.md
- docs/context/domain.md
- docs/architecture/markua.md
- docs/plans/**
- docs/migrations/**
- docs/ops/releasing.md
- docs/guides/adopting.md
- docs/guides/authoring.md
- docs/guides/mcp-server-quickstart.md
- docs/adr/0013-m1-chrome-substrate-single-layer.md
- docs/adr/0023-diagram-render-and-metadata-seam.md
- docs/adr/0026-glossary-source-and-generation-seam.md
- docs/adr/0030-markua-preprocess-to-directive.md
- docs/changelog/2026-08-22-architecture-design-pass.md
- docs/changelog/2026-08-22-markdown-extensions-research.md
- src/scripts/validate-frontmatter.mjs
- src/tests/validate-frontmatter-related-draft.test.ts
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP03 - Make docs/ publishable (drafts, links, sections)

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `implementer-ivan`, or run `spec-kitty agent profile show implementer-ivan`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP03 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
- **Before implementing, rebase on doc-kitty#505** (#503) once it has landed. The Root Dispatcher coordinates it, and it also edits `docs/guides/consumer-setup.md` and `docs/ops/releasing.md`.
- **Outward actions** (push, PR, comment, deploy, settings) need the Operator's confirmation in session (C-003).

## Shared context

- Spec: `kitty-specs/publish-toolkit-docs-site-01MA6E4S/spec.md`. Plan: `plan.md` (decisions A1 to A5). Evidence: `research.md`, `research/spike-astro.config.mjs`, `research/spike-broken-links.txt`.
- House rules (AGENTS.md and the charter):
  - Add an ADR file, never its index row: `docs/adr/README.md` is generated.
  - Add a changelog fragment under `docs/changelog/unreleased/`, never edit `CHANGELOG.md`.
  - Sentence-case headings, one idea per sentence, no puffery.
  - A behaviour change updates its docs in the same change.
- Non-vacuity (tactic `acceptance-criteria-non-vacuity`): every new refusal or absence check gets a positive control on the same fixture.

## Objective

Make `docs/` build with drafts off, pass the broken-link gate with 0 failures, and register only sections that exist. Requirements: FR-005, FR-006, FR-007, C-001; NFR-003 for the site output. Depends on: WP02, which provides the site to build.

## Subtasks

### T010 — Catch related-to-draft before the build

- Today the drafts-off build fails late, at `resolveRelated` (`dangling related reference "architecture/ci-cd-pipeline"`).
- Add a check to `src/scripts/validate-frontmatter.mjs`: a page whose `doc_status` is not draft must not list a draft page in `related`. Report the page and the reference.
- Test it in `src/tests/validate-frontmatter-related-draft.test.ts`, calling the CLI entry point, not a helper:
  - a fixture where a published page relates to a draft fails;
  - the same fixture with the draft promoted passes (positive control).
- It also runs on `example/docs` and on adopters' trees, so this is a behaviour change. Mention it in WP01's changelog fragment, or add a second fragment in this WP and list it in `create_intent` when you do.

### T011 — Fix the related-to-draft pages

Run `pnpm validate:docs` with the new check. For each hit, either drop the draft from `related` or move the link into prose. Do not promote a draft just to pass the check.

### T012 — Apply the link policy to the 37 broken links

Work from `research/spike-broken-links.txt`, re-measured on the `site/` build. For each link:
- **Source citations** (`src/`, `kitty-specs/`, `research/`, `AGENTS.md`, root `README.md`, `agents/`): link the file in the repository on GitHub (`https://github.com/open-kitty/doc-kitty/blob/main/<path>`). This is a citation of source, not documentation.
- **`CHANGELOG.md`**: link the rendered `changelog/releases` page (WP02).
- **`../example`**: link the published example, `https://open-kitty.github.io/doc-kitty/example/`.
- **Internal links that resolve wrongly** (e.g. `plans/roadmap` → `../adr/`, `./features/`): fix the relative path.
- **No blanket rewrite (C-001).** Each change is a reviewed edit.
- **Historical records** (`docs/adr/00xx`, `docs/changelog/2026-08-*`): the charter makes accepted ADRs immutable.
  - Before editing an ADR or a dated changelog page, **ask the Operator** whether link-only maintenance is allowed. Route the question through the WP review or AskUserQuestion.
  - If not allowed, record the alternative and get it approved, for example a toolkit option that marks those links as source citations.

### T013 — Sections match the tree (#299)

- `docs/_meta/sections.yaml` registers `api`, `operations`, `security`, `integrations`, `configuration` and `presentations`, none of which has a folder.
- Remove them, or settle `ops` vs `operations` as #299 asks: one name, matching the folder.
- Done when the build log has no `dk-sections` warning.

### T014 — Old-org and old-example links on pages now published

- `docs/guides/mcp-server-quickstart.md`: the clone URL becomes `open-kitty/doc-kitty` (#502).
- `docs/guides/authoring.md:504` links the example's old URL (`/doc-kitty/guides/scenarios-in-pages/`). Point it at `/doc-kitty/example/guides/scenarios-in-pages/` (FR-003).

### T015 — Prove it

- `DK_PUBLISH_DRAFTS=off pnpm build:site` exits 0.
- `pnpm assert:site-links` reports 0 failures.
- `pnpm validate:docs` and `pnpm validate:links` pass.

## Definition of Done

All of T015 is green. The new validator check is non-vacuous (positive control). Any ADR edit has the Operator's recorded approval.
