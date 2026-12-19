---
title: Slide decks (reveal.js)
description: "Author reveal.js slide decks in Markdown under presentations/ and render them as a distinct presentation surface."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Feature
kind: Feature
moscow:
  level: Must
  rationale: Presentations are a first-class output pillar alongside docsites, required at launch.
tags: [presentations, reveal-js]
related:
  - architecture/slide-decks
  - adr/0012-slide-decks-static-reveal-from-markdown
  - adr/0004-amend-common-docs-as-extensible-variation
---

# Slide decks (reveal.js)

Mission M6. Author reveal.js slide decks in Markdown and render them as a
distinct presentation surface. A deck is a `kind: Presentation` page under a
`presentations/` section of the site's docs tree, such as
`example/docs/presentations/`. The site adds the out-of-frame route
`src/pages/presentations/[...slug].astro`
([ADR-0021](../../adr/0021-deck-routing-seam-out-of-frame-override.md)). The
toolkit's own `docs/` tree has no decks.

Scope: MVP.

Design: [slide-decks.md](../../architecture/slide-decks.md) and
[ADR-0012](../../adr/0012-slide-decks-static-reveal-from-markdown.md) (authoring
convention + static reveal.js pipeline), on top of
[ADR-0011](../../adr/0011-theme-slot-surface-and-per-kind-layouts.md) (the
`Presentation` route + fallback) and
[ADR-0004](../../adr/0004-amend-common-docs-as-extensible-variation.md) (the
`presentations/` section).
