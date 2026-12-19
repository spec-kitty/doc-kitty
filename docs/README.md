---
okf_version: "0.2"
title: DocKitty — Toolkit Documentation
description: Master entry point for the documentation of the DocKitty toolkit itself.
doc_status: active
kind: Hub
updated: 2026-12-19T00:00:00Z
authors:
  - human:stijn
---

# DocKitty — Toolkit Documentation

Documentation **about the toolkit itself** — what it is, the convention it
implements, how it works, and how to adopt it. This `docs/` tree is written in
the very convention it describes (**DocKitty**), and the toolkit builds it into
this site. A second worked example, a docsite that consumes the published
toolkit, lives in
[`example/`](https://github.com/open-kitty/doc-kitty/tree/main/example) and is
published at [/doc-kitty/example/](https://open-kitty.github.io/doc-kitty/example/).

**New here?** Install the toolkit with
[Consumer setup](./guides/consumer-setup.md), or adopt it for an existing tree
with [Adopting the toolkit](./guides/adopting.md).

## Sections

- [Context](./context/) — what DocKitty is, the convention spec, and the
  glossary. **Start with [the convention](./context/convention.md).**
- [Architecture](./architecture/) — how the toolkit turns a `docs/` tree into a
  site plus feeds and an agent-API.
- [Decision Records](./adr/) — why Starlight, README-as-index, root `docs/`,
  and the `agent` extension.
- [Plans](./plans/) — forward design during the iteration phase: the roadmap and
  per-feature specs (starting with the **CI/CD pipeline**).
- [Guides](./guides/) — authoring a page, and adopting the toolkit.
- [Migrations](./migrations/) — upgrading a site from one toolkit release to the next.
- [Changelog](./changelog/) — dated record of notable changes.

## Quick reference

- Toolkit source: [`src/`](https://github.com/open-kitty/doc-kitty/tree/main/src)
- Runnable example: [`example/`](https://github.com/open-kitty/doc-kitty/tree/main/example), published at
  [/doc-kitty/example/](https://open-kitty.github.io/doc-kitty/example/)
- Agent skills: [`agents/`](https://github.com/open-kitty/doc-kitty/tree/main/agents)
- Repo overview: [`README.md`](https://github.com/open-kitty/doc-kitty/blob/main/README.md) and [`AGENTS.md`](https://github.com/open-kitty/doc-kitty/blob/main/AGENTS.md)
