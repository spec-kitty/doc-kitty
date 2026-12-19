# AGENTS.md

Guidance for AI agents working in this repository.

## Documentation

All documentation about this toolkit is in `docs/`, written in **DocKitty**.
Always start at [`docs/README.md`](./docs/README.md).

The canonical section set is declared as data in
[`docs/_meta/sections.yaml`](./docs/_meta/sections.yaml) (the authored section
registry — see [ADR-0004](./docs/adr/0004-amend-common-docs-as-extensible-variation.md)).
It currently holds eight sections:

| Section | Path | Contains |
|---------|------|----------|
| Context | `docs/context/` | Why the toolkit exists, who it serves, and the convention it implements (spec, product, glossary) |
| Architecture | `docs/architecture/` | How the toolkit is built and the reasoning behind it |
| Decision Records | `docs/adr/` | The immutable log of architectural decisions |
| Plans | `docs/plans/` | Roadmap, feature designs, and user journeys |
| Guides | `docs/guides/` | Task-oriented how-tos and tutorials for authors and consumers |
| Operations | `docs/ops/` | Releasing the toolkit and operating its CI/CD, with runbooks |
| Migrations | `docs/migrations/` | Version-to-version migration guides for the contract and toolkit |
| Changelog | `docs/changelog/` | What changed and when, newest first |

`sections.yaml` is the source of truth for section identity, labels, ordering,
and feeds — read it rather than assuming a fixed folder list. When unsure about
the documentation convention, read
[`docs/context/convention.md`](./docs/context/convention.md) first.
When making an architectural decision, check `docs/adr/README.md`.

> The `example/` package has its **own** `docs/` tree — the worked example that
> the example site renders. Don't confuse it with this repo's `docs/`, which
> `site/` publishes as the toolkit's own docs at `/doc-kitty/`
> ([ADR-0092](./docs/adr/0092-publish-the-toolkit-docs-site.md)).
>
> This repo's `docs/` is published with drafts **off**: a published page must
> not link to a `doc_status: draft` page or list one in `related`.
> `pnpm validate:docs` fails on it. Promote the target, or drop the link.

## Agent skills

Reusable skills for operating on a DocKitty tree live in
[`src/skills/`](./src/skills) (`doc-kitty-find`, `-write` and `-scaffold`).
They ship in the `@open-kitty/doc-toolkit` package, and a consumer installs
them with `dockitty-skills` (opt-in, never on package install). They are based
on Common Docs and add the Kitty twists and the toolkit's `dockitty-*`
commands. [`agents/README.md`](./agents/README.md) now only points to them.

The convention itself is staged as Spec Kitty doctrine in
`doctrine/kitty-variation/`: a styleguide, four procedures, a glossary, four
anti-patterns and a structural-lint policy, generated from the vocabulary the
validator enforces (`pnpm generate:doctrine`; never edit it by hand). The files
are handed to spec-kitty-open-packs, which ships them in its `writing` pack
([`doctrine/README.md`](./doctrine/README.md)). The two complement each other:
the skills carry how to operate the toolkit, the doctrine states the
convention. The skills stay when open-packs ships the doctrine
([ADR-0092](./docs/adr/0092-ship-native-skills-in-the-toolkit.md)).

## Repository conventions

- Package manager: **pnpm** (via `corepack enable`).
- The toolkit source is `src/` (`@open-kitty/doc-toolkit`). Two sites build
  from this repo: `site/` (this repo's `docs/`, at `/doc-kitty/`) and
  `example/` (the worked example, at `/doc-kitty/example/`).
- Follow the convention when editing any `docs/` tree: `README.md` is the
  section index and carries frontmatter. The required frontmatter fields are
  `title`, `description`, `doc_status`, `updated`, and `kind`. `type` is
  **optional**: it names the section and, when omitted, is derived from the
  section registry (`docs/_meta/sections.yaml`) — an authored value wins, and a
  mismatch with the derived value is an advisory warning, never a hard failure;
  a root or orphan page with no derivable type is accepted as untyped. `kind`
  names how to read the page and has no derivation source; a consumer's charter
  may relax it with `required_fields.optional: [kind]`. Both `type` and `kind`
  are open-vocabulary and consumer-overridable via `docs/_meta/vocabulary.yaml`.
  See [ADR-0004](./docs/adr/0004-amend-common-docs-as-extensible-variation.md),
  [ADR-0009](./docs/adr/0009-finalize-metadata-contract.md),
  [ADR-0031](./docs/adr/0031-vocabulary-override.md), and
  [ADR-0065](./docs/adr/0065-kind-required-again.md) for the landed contract.
- **Changelog: add a fragment, never edit `CHANGELOG.md`.** A user-visible
  change adds one file, `docs/changelog/unreleased/<issue>-<slug>.md`, with a `section:`
  frontmatter key and the entry as its body. Do not write under
  `## [Unreleased]`: CI (`pnpm validate:changelog`) fails it. The release step
  writes the fragments into a version section. The format is in
  [`docs/changelog/unreleased/README.md`](./docs/changelog/unreleased/README.md); the reasoning is in
  [ADR-0072](./docs/adr/0072-parallel-landing-without-shared-files.md).
  `docs/changelog/` is separate: dated, themed write-ups of a body of work.
- **Doctrine: regenerate, then qualify.** `doctrine/kitty-variation/` holds the
  files open-packs copies into its `writing` pack. It is generated from
  `src/lib/doctrine/kitty-variation.mjs` and the vocabulary in
  `src/lib/vocabulary-core.mjs`. Changing either (the statuses, `type` or `kind`
  sets, required fields or canonical sections included) fails
  `doctrine-kitty-variation.test.ts` until you run `pnpm generate:doctrine`.
  Before the release that carries the change, validate the files with
  Charter's tools. See [`doctrine/README.md`](./doctrine/README.md).
- **ADRs: add the file, never the index row.** A new ADR takes the next free
  number (check `main` and open PRs). Do not edit the table in
  `docs/adr/README.md`: after merge, `.github/workflows/adr-index.yml`
  regenerates it and proposes it as one bot PR on `ci/adr-index`. CI
  (`pnpm validate:adr-ids`) fails two ADRs that share a number.
- **CI under parallel load.** `ci-ok` is the one required check, and CI runs
  on `merge_group` too, so `main` can use a merge queue. Label a PR `pr:pause-ci`
  while you are still reworking it: its lanes skip and `ci-ok` stays red until
  you remove the label. See [Activating and operating CI/CD](./docs/ops/ci-cd.md).
