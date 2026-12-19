---
name: doc-kitty-write
description: Write the actual content of a specific DocKitty file. Use when asked to write, fill in, or populate a doc — e.g. "write the architecture overview", "fill in the threat model", "document our API endpoints", "write an ADR for X". Distinct from scaffolding (empty stubs) — this produces real, substantive content, with correct frontmatter and the optional metadata that can be genuinely inferred.
---

# DocKitty Writer

Write a fully populated `docs/` file. Read the
[convention](https://github.com/open-kitty/doc-kitty/blob/v0.8.3/docs/context/convention.md) first.

## Workflow

1. **Identify the target file** (use `doc-kitty-find` if unsure) and its section
   `type`, from the project's section registry.
2. **Explore the codebase**: `README.md`, `AGENTS.md`, existing `docs/`, config,
   source layout, CI, migrations, tests. Extract all you can without asking.
3. **Ask only what you can't find**, in one message (owners, RTO targets, contacts, …).
4. **Write complete content.** Never leave `TODO`. If something is genuinely
   unknown, write `> Not yet defined — update when X is decided.`
5. **Update related files.** Add the page to its section index's link list
   unless that index is generated; never edit a generated index. After an ADR,
   run `pnpm exec dockitty-adr-index` instead of editing `adr/README.md` ([ADR-0032](https://github.com/open-kitty/doc-kitty/blob/v0.8.3/docs/adr/0032-adr-index-generation.md)).
6. **Validate:** `pnpm exec dockitty-validate-frontmatter docs` and
   `pnpm exec dockitty-check-links docs --strict`.

## Writing standards

- Present tense for architecture/context/reference; imperative mood for
  guides/runbooks.
- Mermaid diagrams for architecture overviews/data models/infrastructure.
- Tables for env vars, endpoints, alerts, error codes.
- Numbered steps in guides and runbooks.
- Don't invent URLs, service names, or credentials not found in the codebase.

## Frontmatter

Required: `title`, `description` (one sentence, at most 180 characters),
`doc_status` (`draft` unless told otherwise), `updated` (today, `YYYY-MM-DD`)
and `kind` (how to read the page: `How-To`, `Reference`, `Explanation`, `Hub`,
`ADR`, …); the project's charter may require more. Also write `type` (derived
from the section registry when omitted). Always stamp:

```yaml
generated:
  by: agent/doc-kitty-write
  at: "2026-10-14T08:00:00Z"   # quoted: an unquoted timestamp parses as a date and fails validation
```

Add optional fields **only when genuinely inferable, never fabricated**:
`tags` (2–4 keywords from real content), `related`, `resource` (integrations
only), `sources` (only with a real citation), the Kitty `agent` block, and
`stale_after`. Suggested durations, advisory: Doc Kitty's convention doesn't set them. They follow Common Docs specification v1.2 (MIT): `security/*` and `configuration/*` `updated` + 6 months; `architecture/*`, `context/*` and `integrations/*` + 12 months.
Whether `stale_after` is required is set by the project's charter (`required_fields`).
Never set `verified`: that's a human action. If the charter requires a field for the
page's status (`required_fields.when_status`) and you can't fill it, keep `doc_status: draft`.

## ADR rules

Never edit an accepted ADR; write a new one to supersede it. Number sequentially
(`NNNN-short-kebab-title.md`). Frontmatter `doc_status` records the *document*
lifecycle (`active`); the *decision* status lives in the body `## Status`.

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v0.8.3
(`src/skills/doc-kitty-write/SKILL.md`, open-kitty/doc-kitty). Based on Common
Docs v1.2 (MIT). The full rules live in the convention linked above.
