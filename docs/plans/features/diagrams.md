---
title: Diagrams (Mermaid + PlantUML)
description: "Author Mermaid and PlantUML diagrams in Markdown — themed, accessible, self-contained. M5 shipped client-side Mermaid; #13 added build-time static-SVG render for both (dual-mode)."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Feature
kind: Feature
moscow:
  level: Should
  rationale: High value for technical docs; the client-side, accessible, themed first slice ships self-contained, with no CDN and no build-time browser.
tags: [diagrams, mermaid, plantuml]
related:
  - architecture/diagrams
  - adr/0023-diagram-render-and-metadata-seam
  - adr/0024-diagram-token-promotion-and-brand-wiring
---

# Diagrams (Mermaid + PlantUML)

Mission M5. Author diagrams as `` ```mermaid `` fences in Markdown and read
them back rendered, themed, and accessible — on documentation pages and inside
the M6 slide decks.

Scope: Extended.

## What shipped in v1

- **Client-side Mermaid render.** `mermaid` and `astro-mermaid` are bundled into
  the site (no CDN, no external service). `astro-mermaid` is used for its
  build-time fence transform only; a single client render owner draws each
  diagram in the browser. There is no build-time headless browser, so the
  example build stays browser-free.
- **Opt-in preset.** A site turns diagrams on through the toolkit preset; a site
  that authors no diagrams carries none of the runtime.
- **`%%` metadata, four non-technical fields.** A leading `%% key: value`
  metadata block carries `title`, `description`, `attribution`, and `source`.
  The build-time transform lifts these into an accessible `<figure>` with a
  caption and the Mermaid accessibility statements. The field set is closed;
  unknown keys stay Mermaid comments.
- **`--dk-diagram-*` theming.** Diagram colours come from the `--dk-diagram-*`
  token subset, so a diagram matches the site's theme in both light and dark
  modes and follows a brand without per-diagram styling.
- **Decks included.** The same render owner draws diagrams inside the out-of-frame
  reveal.js decks, closing the diagrams-in-slides gap M6 left open.

- **Expand to the full window (#185).** Every diagram gets an expand button that
  opens it in a modal lightbox; images in page content expand the same way.

## Build-time render + PlantUML (delivered by #13)

M5 shipped **client-side Mermaid**. Issue **#13 "Enhanced diagram support"** then
added, on top of it:

- **Build-time render (both engines).** A static SVG drawn at build for
  zero-runtime-JS output, via a Playwright/Chromium render for Mermaid.
- **PlantUML.** Rendered at build against a **self-hosted** PlantUML server
  (never `plantuml.com`), with a `'`-comment metadata block matching Mermaid's `%%`.
- **Dual-mode.** Build-render when a headless browser is available; fall back to
  the client Mermaid render otherwise. Themed without JavaScript via a
  `var(--dk-diagram-*)` rewrite; accessibility and the `<figure>` treatment preserved.

See [ADR-0040](../../adr/0040-build-time-diagram-render-dual-mode.md) and the
[diagrams architecture](../../architecture/diagrams.md) for the shipped design.

## Design

The surface and its seams: [diagrams architecture](../../architecture/diagrams.md),
grounded in [ADR-0023](../../adr/0023-diagram-render-and-metadata-seam.md)
(render ownership and the `%%` → accessible-figure seam) and
[ADR-0024](../../adr/0024-diagram-token-promotion-and-brand-wiring.md)
(`--dk-diagram-*` promotion and brand wiring).
