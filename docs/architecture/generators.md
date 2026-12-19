---
title: Generators
description: The generated discovery surfaces (sitemap-index.xml, rss.xml, llms.txt, and the JSON agent-API) plus the advisory MCP wiring pointer, and their route handlers.
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Architecture
kind: Reference
tags: [generators, sitemap, rss, llms-txt, agent-api]
related:
  - architecture/overview
  - architecture/metadata-model
  - architecture/section-registry
---

# Generators

Beyond rendering pages, the toolkit generates four discovery surfaces from page
metadata, and can point agents at a fifth, consumer-side one. Three serve
standard clients (search engines, feed readers); the
fourth is the agent-API. Each is a route handler a consuming site mounts as a
short endpoint file. This page expands the surfaces the
[overview](./overview.md) summarizes.

<!-- Outline — to be fleshed out. One short section per surface. -->

- **`sitemap-index.xml`** — the sitemap entry point. It links to `sitemap-0.xml`, which lists every published page whose section feeds `sitemap`, via the
  `@astrojs/sitemap` preset. Inclusion composes the per-page `doc_status` gate with
  the section-level `feeds` filter (a section that omits `feeds` feeds all four
  surfaces; an absent registry filters nothing).
- **`rss.xml`** — published, non-deck pages whose section feeds `rss`, newest
  first; the `rssRoute` handler and its item shape. Every item has a `<pubDate>`:
  `updated`, else the page's `generated.at` stamp (any stamp, `feedInstant`),
  and a page with neither is not an item (#190, #226). A scaffold stamp
  (`doc-kitty-scaffold/<version>`) is provenance only. It records where a page
  started and never makes the page "generated". RSS may read its `at` as a
  fallback date, but the OKF export never takes it as the last content change.
  The `feeds` filter composes with the publication state / `kind` gating.
- **`llms.txt`** — discoverable pages whose section feeds `llms`, grouped by section
  in registry `order` with the section `label` as the group heading; the
  `llmsTxtRoute` handler; how the `agent` block filters and orders entries within a
  group. Each section group also emits a **blurb line** = the section `README`
  description **??** the registry `purpose` (README wins; a section with neither
  emits no blurb line). A paged hub ([Page large hub listings](../guides/paged-hub-listing.md))
  adds one line per listing page right after its own line:
  `- [<Hub>, page N](<url>): children A–B of C`.
- **The agent-API** — `agentIndexRoute` and `agentPageRoute`:
  - `/api/index.json` — a browsable, structured map of the corpus, sections in
    registry order.
  - `/api/pages/<id>.json` — one page's metadata plus its raw Markdown. A
    `::gherkin` include is expanded into the scenarios it renders and listed
    under `includes` ([ADR-0051](../adr/0051-gherkin-in-any-page.md)).
  - Listing pages of a paged hub ([ADR-0089](../adr/0089-paged-hub-listing.md)):
    `/api/index.json` holds one `kind: "Listing"` record per listing page from 2
    on, with `listing_of` (the hub), `page` and `of` (the page count), after the
    docs records and before the OpenAPI records. A hub the index leaves out has
    none. `/api/pages/<hub>/page/<n>.json` adds `children` (slug, title, URL of
    each page it lists) and a Markdown list of them. No child is listed twice.
  - `/api/scenarios.json` (`scenarioIndexRoute`, only on sites with Gherkin
    feature pages) — every published generated feature page with its scenarios:
    rule, heading anchor, tags, steps and Examples. `llms.txt` advertises it only
    when such a page exists. See [Gherkin feature pages](./gherkin-pages.md).
  - Discovery, not RAG: an agent finds the whole corpus from one file and fetches
    clean source for exactly what it needs.
- **The MCP wiring pointer** - the fifth discovery surface, and the only one
  that is advisory rather than emitted content. A site that passes
  `links: { mcp: true }` to `agentIndexRoute` (and `llmsTxtRoute` for the
  one-line human-facing mention) advertises in `/api/index.json` (`_links.mcp`)
  and `llms.txt` how to launch the generic `@spec-kitty/doc-kitty-mcp` server
  over the agent-API artifacts above. The package is not published yet, so
  both surfaces say so and point at the build-from-source steps in the
  [MCP server quickstart](../guides/mcp-server-quickstart.md#build-from-source)
  rather than at an `npm:` name. The server is consumer-side: it runs
  on the reader's machine over stdio against the already-published JSON, so a
  static host never hosts anything, and it is a strict pass-through (projection
  of published fields only; no derivation, no server-side index). Opt-in,
  default off. See
  [ADR-0073](../adr/0073-generic-mcp-server-over-published-artifacts.md).
- **What every surface shares** — publication gating from the
  [metadata model](./metadata-model.md), section order from the
  [section registry](./section-registry.md)'s `order`, and the registry's `feeds`
  per-surface filter (composed on top of the per-page gating; absent = all four).
  No surface hardcodes the section list.
- **How a site mounts them** — two-line endpoint files plus the `<head>` links
  from `defineDocKittyIntegrations`.
