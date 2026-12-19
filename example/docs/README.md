---
okf_version: "0.2"
title: DocKitty Example
description: Master entry point for the example docsite built with DocKitty.
doc_status: active
kind: Hub
updated: 2026-08-21T00:00:00Z
authors:
  - human:stijn
---

# DocKitty Example

A minimal, deployable docsite that renders a **DocKitty**
`docs/` tree with [`@open-kitty/doc-toolkit`](https://github.com/open-kitty/doc-kitty).
It exists to show the convention in practice and to prove the generated
artifacts:

<!--
  The hrefs below are RELATIVE on purpose. This page renders at the site root, so
  `./rss.xml` resolves under the site `base` — a root-absolute `/rss.xml` drops
  the base and 404s on any based deployment (the nightly link smoke caught exactly
  that when this docsite published under `/doc-kitty/`; it is now under
  `/doc-kitty/example/`). The visible
  label keeps the leading slash: it names the site-root artifact, not the href.
-->

- [`/sitemap-index.xml`](./sitemap-index.xml) — search-engine discovery
- [`/rss.xml`](./rss.xml) — subscribe to documentation changes
- [`/llms.txt`](./llms.txt) — the agent-facing index
- [`/api/index.json`](./api/index.json) — the machine-readable corpus map

## Sections

Ordered for progressive disclosure (context → operations):

- [Context](./context/) — why this exists and its domain vocabulary.
- [Architecture](./architecture/) — current system design.
- [Decision Records](./adr/) — the immutable ADR log.
- [Guides](./guides/) — how-to for humans and agents.
- [Changelog](./changelog/) — release history.

> Only a subset of the twelve Common Docs sections is populated here; the rest
> (`plans`, `api`, `configuration`, `integrations`, `security`, `operations`,
> `migrations`) are scaffolded the same way with `scaffold.mjs`.

## Quick reference

- Run locally: `pnpm --filter example dev`
- Build: `pnpm --filter example build`
- See also: the repo [`README.md`](https://github.com/open-kitty/doc-kitty) and its
  `AGENTS.md`.
