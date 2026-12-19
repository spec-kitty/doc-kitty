---
title: "ADR-0092: Ship the native skills in the toolkit package"
description: The DocKitty agent skills ship hand-authored in the toolkit package, with their own drift gate and an opt-in install command, and stay when open-packs ships the doctrine.
doc_status: active
updated: 2026-12-19T00:00:00Z
type: ADR
kind: ADR
authors:
  - process:claude-code
related:
  - adr/0079-kitty-packs-through-a-charter-contract-reader
  - adr/0042-native-documentation-charter
  - adr/0032-adr-index-generation
  - guides/consumer-setup
  - guides/adopting
---

# ADR-0092: Ship the native skills in the toolkit package

## Status

Proposed (2026-12-19).

## Context

The DocKitty agent skills (find, write, scaffold and convert) lived in the
repository's `agents/` folder (#504). The package root of
`@open-kitty/doc-toolkit` is `src/`, so the skills never reached a consumer.
Their links and commands were repository-internal (`../../docs/…`,
`node src/scripts/…`), and they had drifted from the vocabulary the validator
enforces: twelve sections where there are thirteen, a fixed `README.md` index
where the basename is configurable, and a hand-edited ADR index where it is
generated ([ADR-0032](./0032-adr-index-generation.md)).

The stated direction was to retire them once spec-kitty-open-packs shipped the
convention doctrine in its `writing` pack
([ADR-0079](./0079-kitty-packs-through-a-charter-contract-reader.md)). That
doctrine states the convention, not the toolkit: nothing in it says how to run
the `dockitty-*` commands. Wayfinder's Native Kitty disposition (D1 to D4)
governs the alternative: Doc Kitty keeps the material it alone carries (D1, D4),
does not make a consumer go through Spec Kitty or Charter to reach it (D2,
[ADR-0042](./0042-native-documentation-charter.md)), and treats placing files in
a consumer's environment as provisioning the consumer asks for (D3).

A Phase 0 squad of four lenses, one of them opposed, weighed three mechanisms:
generate the skills from the doctrine source, ship them in the npm package, or
serve them through `doc-kitty-mcp`. All four chose the package and rejected the
MCP server.

## Decision

1. **Ship hand-authored skills in the package.** `doc-kitty-find`,
   `doc-kitty-write` and `doc-kitty-scaffold` live in `src/skills/<name>/SKILL.md`
   and ship in `@open-kitty/doc-toolkit` under `skills/`. Their frontmatter is
   `name` and `description` only, so one file serves `.claude/skills/` and
   `.agents/skills/`. They are based on Common Docs and name the doctrine only as
   provenance. `agents/` becomes a pointer.
2. **A separate drift gate.** A test of its own, not the doctrine generator,
   checks the skills against the vocabulary the validator enforces, the
   `dockitty-*` names against the package's `bin`, and their links, with seeded
   positive controls.
3. **An opt-in install command.** `dockitty-skills install|check|remove|list`
   places the skills in a harness skill root (`--harness claude|agents`, or
   `--target <dir>`). It runs only when invoked, never on package install. It
   writes a provenance marker, never writes over or removes a directory it did
   not install, and keeps a locally edited copy unless `--force-owned`.
4. **Links pinned to the release tag.** The skills link to
   `https://github.com/open-kitty/doc-kitty/blob/v<version>/…`, and the version
   in those links must equal the package version. Once the docs site (#501)
   publishes a page at a confirmed route, the links to that page switch to the
   site. Links to doctrine sources, which #501 does not publish, and to any page
   without a confirmed route stay pinned to the release tag.
5. **Convert is retired.** Migrating an existing tree is the
   [adopting guide](../guides/adopting.md)'s job.
6. **The skills are not retired when open-packs ships the doctrine.** The two
   complement each other: the skills carry toolkit operation, the doctrine
   states the convention and is the skills' provenance.

## Consequences

### Positive

- A consumer who installs the toolkit has the skills, at the matching version,
  without Spec Kitty, Charter or a running server.
- The drift that went unnoticed in `agents/` now fails a test.

### Negative

- Each release updates the tag-pinned links in `src/skills/*/SKILL.md`
  ([Releasing](../ops/releasing.md), step 1); the gate fails until it does.
- The skills and the doctrine say some things twice. The gate covers the
  vocabulary values, not the prose.

### Neutral

- When #501 publishes the site, only links to pages it publishes at confirmed
  routes (so far the consumer-setup and adopting guides) switch from the GitHub
  source to the site, and this ADR's decision 4 is superseded in that part.
  Links to `doctrine/kitty-variation/procedures/*.procedure.yaml` stay pinned
  to the release tag.
- Follow-up: the routes of the convention (`docs/context/convention.md`) and
  the ADRs the skills link to must be confirmed as stable with #501 before
  those links switch; until then they stay pinned to the release tag.
- `doctrine/kitty-variation/` keeps its convert procedure: that is the
  convention's, and outside this decision.

## Alternatives considered

- **Generate the skills from the pack generator** (`kitty-variation.mjs`). It
  would tie the skills to the doctrine's digest and release line, contend with
  the pack's own changes, and put toolkit operation into a file set that states
  the convention only. One squad lens dissented: the researcher would accept
  generation once #503 landed. It was not taken even so: generating would mix
  toolkit-operation text into the pack generator, which states the convention
  only, and the skills would compete with the pack for the same module.
- **Serve them through the MCP server.** `doc-kitty-mcp` is unpublished, is a
  projection over a site corpus rather than a skill format, and would make a
  running server compulsory mediation.
- **Retire the skills when open-packs ships the doctrine.** It would remove the
  only place that tells an assistant how to run the toolkit.
- **Pointer-only skills** into Spec Kitty or Charter. A consumer of the toolkit
  need not have either, and the doctrine does not hold the toolkit material.
