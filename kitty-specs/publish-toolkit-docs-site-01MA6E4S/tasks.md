# Tasks: Publish the toolkit's own docs site

**Mission**: `publish-toolkit-docs-site-01MA6E4S` · **Spec**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md)

Subtask completion is event-sourced. Record it with `spec-kitty agent tasks mark-status <Txxx> --status done`.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Write ADR-0092 amending ADR-0007 | WP01 | [P] |
| T002 | Update the CI/CD pipeline design and the ops page | WP01 | |
| T003 | Amend the charter line on deployed repo docs (A5) | WP01 | |
| T004 | Changelog fragment | WP01 | |
| T005 | Scaffold the `site/` workspace package | WP02 | [P] |
| T006 | `site/astro.config.mjs` over `../docs` | WP02 | |
| T007 | Content config, with a shared changelog loader | WP02 | |
| T008 | `build-site` composite action | WP02 | |
| T009 | Measure the site build with drafts on and off | WP02 | |
| T010 | Validator: no draft in a published page's `related` | WP03 | |
| T011 | Fix related-to-draft pages | WP03 | |
| T012 | Apply the link policy to the broken links | WP03 | |
| T013 | `sections.yaml` matches the tree (#299) | WP03 | |
| T014 | Old-org and old-example links on published pages | WP03 | |
| T015 | Prove: drafts-off build and link gate | WP03 | |
| T016 | Example base becomes `/doc-kitty/example` | WP04 | [P] |
| T017 | Gates and tests that read the base | WP04 | |
| T018 | Leave the fixtures from older builds alone, and say why | WP04 | |
| T019 | Test: no link to an old example URL remains | WP04 | |
| T020 | Confirm the toolkit `homepage` | WP04 | |
| T021 | Delete the example's `install.md` | WP05 | |
| T022 | Point the example at the toolkit guide | WP05 | |
| T023 | Retarget `install-guide.test.ts` to `consumer-setup.md` | WP05 | |
| T024 | Prove: one install guide | WP05 | |
| T025 | Classifier: docs changes build the site | WP06 | |
| T026 | CI `build-site` lane in `ci-ok`; example base flags | WP06 | |
| T027 | Collision-safe Pages assembly | WP06 | |
| T028 | Deploy both sites in one artifact | WP06 | |
| T029 | Nightly smoke checks both sites (A4) | WP06 | |
| T030 | Prove: workflow tests and dry-run assembly | WP06 | |
| T031 | Accessibility smoke for the toolkit site | WP06 | |

## Phase 1: Foundation

### WP01 — Decision record: docs/ is deployed content

Prompt: [tasks/WP01-decision-record.md](tasks/WP01-decision-record.md). Priority P1. Dependencies: none.

- **Goal**: Record the decision before code cites it: a new ADR amends ADR-0007, together with the design doc, the ops page and the charter line.
- **Independent test**: `validate:docs`, `validate:links` and `validate:adr-ids` pass, and ADR-0007 is unchanged.
- **Risks**: The Operator reviews the charter diff.

T001 Write ADR-0092 amending ADR-0007 (WP01)
T002 Update the CI/CD pipeline design and the ops page (WP01)
T003 Amend the charter line on deployed repo docs (WP01)
T004 Changelog fragment (WP01)

### WP02 — Toolkit docs site package (site/)

Prompt: [tasks/WP02-site-package.md](tasks/WP02-site-package.md). Priority P1. Dependencies: none.

- **Goal**: `site/` builds `docs/` at `/doc-kitty/`, with one build definition.
- **Independent test**: `pnpm build:site` with drafts on exits 0, and the root is the toolkit hub.
- **Risks**: Diagram build-render over `docs/` has not been tried, and docs outside the package root must be read without a symlink.

T005 Scaffold the site workspace package (WP02)
T006 site astro config over ../docs (WP02)
T007 Content config with a shared changelog loader (WP02)
T008 build-site composite action (WP02)
T009 Measure the site build with drafts on and off (WP02)

### WP04 — Move the example to /doc-kitty/example/

Prompt: [tasks/WP04-example-move.md](tasks/WP04-example-move.md). Priority P1. Dependencies: none. It can run in parallel with WP01 and WP02.

- **Goal**: The example is built and checked at `/doc-kitty/example`, and no link to its old URLs remains (A3).
- **Independent test**: the example gates pass with the new base, and `old-example-links.test.ts` passes with a positive control.

T016 Example base becomes /doc-kitty/example (WP04)
T017 Gates and tests that read the base (WP04)
T018 Leave the fixtures from older builds alone, and say why (WP04)
T019 Test: no link to an old example URL remains (WP04)
T020 Confirm the toolkit homepage (WP04)

## Phase 2: Content and integration

### WP03 — Make docs/ publishable

Prompt: [tasks/WP03-publishable-docs.md](tasks/WP03-publishable-docs.md). Priority P1. Depends on WP02.

- **Goal**: The drafts-off build passes, the link gate reports 0 failures, and the sections match the tree.
- **Risks**: Links in accepted ADRs and dated changelog pages need the Operator's ruling first (charter: ADRs are immutable).

T010 Validator: no draft in a published page's related (WP03)
T011 Fix related-to-draft pages (WP03)
T012 Apply the link policy to the broken links (WP03)
T013 sections.yaml matches the tree (WP03)
T014 Old-org and old-example links on published pages (WP03)
T015 Prove: drafts-off build and link gate (WP03)

### WP05 — One install guide

Prompt: [tasks/WP05-one-install-guide.md](tasks/WP05-one-install-guide.md). Priority P2. Depends on WP04.

- **Goal**: `consumer-setup.md` is the only install guide and is pinned by a test.
- **Risks**: The native-skills Mission and doc-kitty#505 also edit `consumer-setup.md`. Coordinate through the Root Dispatcher.

T021 Delete the example install.md (WP05)
T022 Point the example at the toolkit guide (WP05)
T023 Retarget install-guide.test.ts to consumer-setup.md (WP05)
T024 Prove: one install guide (WP05)

### WP06 — CI and deploy for both sites

Prompt: [tasks/WP06-ci-and-deploy.md](tasks/WP06-ci-and-deploy.md). Priority P1. Depends on WP01, WP02 and WP04.

- **Goal**: Docs changes build and check the site before merge (a pinned gate set and an a11y smoke), `main` publishes both sites in one artifact, and the nightly checks both.
- **Risks**: Merging deploys; that needs the Operator's confirmation.

T025 Classifier: docs changes build the site (WP06)
T026 CI build-site lane in ci-ok; example base flags (WP06)
T027 Collision-safe Pages assembly (WP06)
T028 Deploy both sites in one artifact (WP06)
T029 Nightly smoke checks both sites (WP06)
T030 Prove: workflow tests and dry-run assembly (WP06)
T031 Accessibility smoke for the toolkit site (WP06)

## Parallelization

- WP01, WP02 and WP04 can start together.
- WP03 follows WP02. WP05 follows WP04. WP06 follows WP01, WP02 and WP04.
- MVP: WP02 + WP03 publish `docs/` locally. WP06 is needed to ship.
