---
okf_version: "0.2"
title: Architecture
description: "How the toolkit turns a Common Docs tree into a site plus feeds and an agent-API: the current design."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Architecture
kind: Hub
agent:
  priority: 0.8
---

# Architecture

This section describes the **current** design of the toolkit: how it reads a
DocKitty `docs/` tree and produces a Starlight site plus a sitemap,
an RSS feed, `llms.txt`, and a JSON agent-API. It describes what exists today,
in the present tense — planned work lives in [Plans](../plans/), and the reasons
behind the design live in the [decision records](../adr/).

Start with the [overview](./overview.md) for the whole map, then read the detail
page for the part you care about.

## The map

- [Overview](./overview.md) — components, data flow, the generators, and the
  version-sensitive spots. Read this first.

## Component detail

Each page below expands one component the overview only names, one concern per
page:

- [Loader and schema](./loader-and-schema.md) — how `docKittyDocsLoader` reads
  repo-root `docs/`, rewrites `README.md` to a section slug, and how
  `docKittyDocsSchema` validates frontmatter.
- [Metadata model](./metadata-model.md) — the frontmatter contract every page
  carries and how the toolkit reads it: publication gating, section ordering, and
  agent-record shaping (`lib/metadata.ts`).
- [Section registry](./section-registry.md) — the `docs/_meta/sections.yaml`
  schema: section label, order, type, and which surfaces each section feeds.
- [Generators](./generators.md) — the four output surfaces
  (`sitemap-index.xml`, `rss.xml`, `llms.txt`, the agent-API) and their route
  handlers.
- [Content graph](./content-graph.md) — the `api/content-graph.json` file: nodes,
  edges, relation kinds and ordering.
- [Starlight integration](./starlight-integration.md) —
  `defineDocKittyIntegrations`: the Starlight and sitemap preset, the feed and
  agent-API `<head>` links, and theming.
- [Page chrome](./page-chrome.md) — served-surface detection, the opt-in sidebar
  renderer, hub placement of the metadata blocks, and the shared disclosure
  control.
- Builder scripts (stub, not yet published) — `scaffold.mjs`, `new-doc.mjs`,
  and `validate-frontmatter.mjs`.
- [Theming and chrome](./theming.md) — how a consumer rebrands the site without
  forking: the theme surface, layering, and the default-vs-brand split.
- [Spec Kitty brand theme](./theming-spec-kitty-brand.md) — the first brand theme's
  derived `--dk-*` values and atomic-design chrome, self-contained.
- [Slide decks](./slide-decks.md) — how a Markdown-authored deck becomes a static
  reveal.js presentation: the splitting convention, the build pipeline, the fallback.
- [Gherkin feature pages](./gherkin-pages.md) — how the opt-in `gherkin` preset
  generates `Specification` pages from `.feature` files: the codegen seam,
  ownership and pruning, determinism, and the `--check` drift gate.
- [OpenAPI pages](./openapi-pages.md) — how the opt-in `openapi` option
  materialises spec versions once and projects them onto every surface: the
  source registry, the raw-document publisher, the synthetic agent entries,
  and the gates that pin them.
- [Kitty packs (target design)](./packs.md) — the envisioned shape of pack pages
  per ADR-0079: the charter-contract reader, `PackModel`, the generator and its
  per-directory ownership, contract pinning, and what each slice builds.

## Build and delivery

- [CI/CD Pipeline](./ci-cd-pipeline.md) — path-scoped tests, doc sanity checks,
  and the example-site deployment; the design behind
  [ADR-0007](../adr/0007-ci-cd-path-scoped-lanes.md).

## Research

- [Architecture research](./research/) — investigations that feed these designs and
  the ADRs, starting with
  [Astro Markdown extensions](./research/astro-markdown-extensions.md).

## How this section relates to the overview

The overview is the single-page map of components and data flow; it stays the
entry point. The detail pages drill into each component it lists, so the overview
does not need to grow. When a component changes, update its detail page and, if
the shape of the flow changed, the overview diagram.

_Last architecture review: 2026-08-21._
