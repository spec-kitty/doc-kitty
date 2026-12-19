---
name: doc-kitty-find
description: Locate the right DocKitty file for a question, or identify the gap where one should exist. Use when asked "where are the docs for X", "which file documents Y", "is there a doc about Z", or before writing so you edit the correct file. Prefers metadata and the generated agent index over full-text scanning.
---

# DocKitty Finder

Find the `docs/` file that answers a question, or determine that it doesn't
exist yet and say where it should live.

## Workflow

1. **Map the intent to a section** through the project's section registry
   (`docs/_meta/sections.yaml`, or `sections` in `docs/_meta/charter.yaml`):
   each entry's `id`, `type` and `purpose`. See the
   [convention](https://github.com/open-kitty/doc-kitty/blob/v0.8.3/docs/context/convention.md).
2. **Prefer metadata over scanning:**
   - Read the section's index page for its link list. It is `README.md` unless
     the site sets another index basename: `indexBasename` (the Astro option) or
     `sections.index_basename` in `docs/_meta/charter.yaml`.
   - If the site is built, use the agent index: `GET /api/index.json` for the
     map (filter by `type`, `kind`, `tags`, `doc_status`), then
     `GET /api/pages/<id>.json` for one page's metadata, `keywords` and Markdown.
   - Otherwise grep frontmatter `title`/`description`/`tags` across `docs/**`.
3. **Report** the best-matching file path and route, or, if none fits, the
   section and filename where it *should* be created, and hand off to
   `doc-kitty-write`.

## Tips

- A section's index page maps to its directory route (README-as-index).
- `doc_status: draft` pages are left out of the agent index, `llms.txt`,
  `rss.xml` and `sitemap-index.xml`, and out of the built site entirely when it
  is built with `DK_PUBLISH_DRAFTS=off`. Check the source tree, not just the
  API, when a doc seems missing.
- Behaviour specs, when a site turns on the `gherkin` option, are generated pages
  under the `behaviour` section (configurable) with `kind: Specification`, one per
  Gherkin `.feature` file, named in the page's `sources:`. Edit that file, never
  the generated page. Feature tags such as `@dk:mission=<slug>` and
  `@dk:adr=<n>` become `related` refs: filter on `related` to find the specs for
  a mission or decision.
- `GET /api/scenarios.json` lists every published feature page (`id`, `url`,
  `source`, `tags`, `related`) and its scenarios: `rule`, `anchor` (append
  `#<anchor>` to the page `url`), source `line`, `tags`, `outline`, `steps` and
  `examples`. Query it for "which scenarios cover X". Drafts are not listed.
- A page can embed scenarios with a `::gherkin{src="…" scenario="…"}` (or
  `tags="…"`) include. Its `/api/pages/<id>.json` `markdown` already holds the
  included scenarios, and `includes` lists each one's `src` and its `scenario`
  or `tags`. Edit the `.feature` file named in `src`.
- Optional: where `@spec-kitty/doc-kitty-mcp` is installed, it can serve the
  same corpus to an agent. Nothing here needs it.

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v0.8.3
(`src/skills/doc-kitty-find/SKILL.md`, open-kitty/doc-kitty). Based on Common
Docs v1.2 (MIT). The full rules live in the convention linked above.
