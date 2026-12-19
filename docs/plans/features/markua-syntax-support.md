---
title: Markua syntax support (subset)
description: "Support a practical subset of Markua so Leanpub-authored Markdown renders correctly in the docsite."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Feature
kind: Feature
moscow:
  level: Should
  rationale: The stated near-term focus and Leanpub compatibility, but the base renders without it, so not a Must.
tags: [markua, markdown]
related:
  - architecture/research/markua-syntax-support
  - architecture/research/astro-markdown-extensions
---

# Markua syntax support (subset)

Support a practical subset of Markua syntax so Leanpub-authored Markdown renders
correctly, using Astro's Markdown extension mechanisms.

Scope: MVP.

Design: [Markua syntax support](../../architecture/research/markua-syntax-support.md)
and [Astro Markdown extensions](../../architecture/research/astro-markdown-extensions.md).
