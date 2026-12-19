---
work_package_id: WP01
title: 'Decision record: docs/ is deployed content'
dependencies: []
requirement_refs:
- FR-010
- C-004
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-publish-toolkit-docs-site-01MA6E4S
base_commit: 4acd0db287d34dc5fd3243beaf34dedb01fbe496
created_at: '2026-12-19T06:34:11.229913+00:00'
subtasks:
- T001
- T002
- T003
- T004
history:
- timestamp: '2026-12-19T06:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: architect-alphonso
authoritative_surface: docs/adr/
create_intent:
- docs/adr/0092-publish-the-toolkit-docs-site.md
- docs/changelog/unreleased/publish-toolkit-docs-site.md
execution_mode: code_change
owned_files:
- docs/adr/0092-publish-the-toolkit-docs-site.md
- docs/architecture/ci-cd-pipeline.md
- docs/ops/ci-cd.md
- .kittify/charter/charter.md
- .kittify/charter/charter.yaml
- .kittify/charter/interview/answers.yaml
- docs/changelog/unreleased/publish-toolkit-docs-site.md
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP01 - Decision record: docs/ is deployed content

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `architect-alphonso`, or run `spec-kitty agent profile show architect-alphonso`.
- Then load the action context: `spec-kitty charter context --action implement --json`.

## Branch strategy

- Planning branch: `kitty/mission-publish-toolkit-docs-site-01MA6E4S`. The final merge target is `main`, through the mission branch.
- The execution worktree is allocated per computed lane from `lanes.json`. Run `spec-kitty agent action implement WP01 --agent claude --mission publish-toolkit-docs-site-01MA6E4S`. Never pick a base branch by hand.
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

Record the decision before any code cites it. `docs/` becomes deployed content.
- The toolkit docs site is at `/doc-kitty/` and the example at `/doc-kitty/example/`.
- Old example URLs are not redirected.
- The link policy applies.

ADR-0007 stays untouched: ADRs are immutable, so a new ADR amends it. Requirements: FR-010, C-004. Depends on: none.

## Subtasks

### T001 — Write ADR-0092 (amends ADR-0007)

- Check the next free id with `pnpm validate:adr-ids`. 0092 is expected; 0086 is a known gap, so do not reuse it.
- Follow `docs/adr/template.md`. The required sections:
  - **Context**: ADR-0007's "`repo_docs` is not deployed" described the repository in 2026-08, with "(yet)" in the design. #193 shows the cost: it led to a duplicated install guide. Cite `research.md`.
  - **Decision**:
    - `docs/` is built by the `site/` package at base `/doc-kitty`.
    - The example is built at `/doc-kitty/example`. Both ship in one Pages artifact.
    - `repo_docs` changes build the site in CI and redeploy on `main`.
    - `agents/**` and root `*.md` stay sanity-only, except `CHANGELOG.md`, which the site renders.
    - Path-scoped lanes and the single `ci-ok` check stay.
    - Old example URLs are not redirected. Links to them in tracked files are updated or removed.
    - Link policy: source citations link the repository, documentation is rendered on the site, and there is no blanket rewrite to GitHub.
  - **Consequences**: live example URLs break, and the organisation site's deep links are handled by the Root Dispatcher. `docs/` must pass the drafts-off build and the link gate.
  - **Alternatives**:
    - Linking to GitHub (rejected by the Operator).
    - The toolkit docs under a sub-path (rejected: visitors land on the demo).
    - Redirect stubs (rejected by the Operator).
  - Frontmatter: `related: [adr/0007-ci-cd-path-scoped-lanes, architecture/ci-cd-pipeline]`.

### T002 — Update the CI/CD pipeline design

`docs/architecture/ci-cd-pipeline.md`:
- In the change-surface map, `repo_docs` means "deployed through the toolkit docs site".
- Add a `build-site` column or lane to the lane matrix.
- Update the deploy footnotes.
- Drop "not deployed (yet)".
- Link ADR-0092.

Mirror the change in `docs/ops/ci-cd.md`. The lane names must match what WP06 implements: `build-site`, `deploy`.

### T003 — Amend the charter line (A5)

- The charter says "repo docs are not deployed so they run sanity only" in `.kittify/charter/charter.md`, Quality and delivery. Its source is `.kittify/charter/interview/answers.yaml:38`.
- If `charter.md` is generated, change the interview answer and regenerate with the `spec-kitty charter` command that produced it (see `synthesis-manifest.yaml`). Otherwise edit both files consistently.
- New wording: both the example and the toolkit docs (`docs/`) are deployed, so both build; `agents/` and root Markdown run sanity only.
- **The Operator reviews this diff before merge. Call it out in the review request.**

### T004 — Changelog fragment

Add `docs/changelog/unreleased/publish-toolkit-docs-site.md`, following `docs/changelog/unreleased/README.md`. It should say:
- the toolkit's own docs are published at `/doc-kitty/`;
- the example moved to `/doc-kitty/example/`, without redirects;
- the install guide is `/guides/consumer-setup/`.

## Definition of Done

- ADR-0092 is accepted in content and `validate:docs`, `validate:links`, `validate:adr-ids` pass. Do not hand-edit the ADR index.
- The design doc, the ops page and the charter agree with the ADR.
- The changelog fragment passes `pnpm validate:changelog`.

## Reviewer guidance

- ADR-0007's file is unchanged (`git diff main -- docs/adr/0007*` is empty).
- The charter diff is one rule, reviewed by the Operator.
