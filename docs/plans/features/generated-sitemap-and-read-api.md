---
title: Generated sitemap + HATEOAS read API
description: "An SEO sitemap and a richer machine-readable read API with _links, refining discovery beyond the basics."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Feature
kind: Feature
moscow:
  level: Should
  rationale: "SEO sitemap and a richer machine-readable (_links) read API refine discovery beyond the MVP basics."
tags: [generators, sitemap, agent-api, hateoas]
related:
  - architecture/generators
---

# Generated sitemap + HATEOAS read API

Generate `sitemap-index.xml` for search engines and a richer machine-readable
read API whose records carry `_links` (HATEOAS-style), so agents can traverse the
corpus.
This refines the discovery the MVP already provides through `rss.xml` and
`llms.txt`.

Scope: Extended.

Status: shipped. `api/index.json` links to itself, `llms.txt`, the sitemap and
the feeds the site mounts; each page record links to its JSON, its HTML page and
its related pages. The relation names and the `links` option are in
[ADR-0058](../../adr/0058-build-state-owner-and-config-split.md).

Design: [generators](../../architecture/generators.md).
