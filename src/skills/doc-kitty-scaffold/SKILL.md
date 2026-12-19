---
name: doc-kitty-scaffold
description: Scaffold the standard DocKitty docs/ structure in a project — section directories and stub files with correct frontmatter, each section indexed by a frontmatter-carrying README.md. Use when asked to "set up docs", "scaffold documentation", "create the docs structure", or "add docs to this project".
---

# DocKitty Scaffolder

Scaffold the repo-root `docs/` structure defined by DocKitty.

## Workflow

1. **Check what exists.** If `docs/` exists, note which sections are present.
   Never overwrite an existing file; the command skips them.
2. **Emit the tree.** The command applies the Kitty twists itself:

   ```sh
   pnpm exec dockitty-scaffold docs                       # the default sections
   pnpm exec dockitty-scaffold docs --sections context,architecture,guides
   ```

   Ask only if the user wants a subset.
3. **Wire agents in.** Point the repo-root `AGENTS.md`/`CLAUDE.md` at
   `docs/README.md` as the starting point.
4. **Validate:** `pnpm exec dockitty-validate-frontmatter docs`.

## Frontmatter for a hand-written stub

The command writes its own stubs. For one written by hand, here a section index:

```yaml
---
title: Short descriptive title
description: One sentence describing what this document contains.
doc_status: draft
okf_version: "0.2"   # every index page; the bundle-root docs/README.md omits `type`
updated: <today, YYYY-MM-DD>
type: <the section's type from the section registry>
kind: Hub            # a section index; other stubs take their page kind
generated:
  by: agent/doc-kitty-scaffold
  at: "<UTC instant, YYYY-MM-DDTHH:MM:SSZ>"
---
```

Don't fabricate `tags`, `related`, `sources` or `stale_after` at scaffold time;
leave that to `doc-kitty-write`.

**Summary.** This skill summarises the full rules: the
[convention](https://github.com/open-kitty/doc-kitty/blob/v0.8.3/docs/context/convention.md),
and, as provenance, the `kitty-variation` styleguide and
[`kitty-variation-scaffold`](https://github.com/open-kitty/doc-kitty/blob/v0.8.3/doctrine/kitty-variation/procedures/kitty-variation-scaffold.procedure.yaml)
procedure, folded into open-packs' `writing` pack.

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v0.8.3
(`src/skills/doc-kitty-scaffold/SKILL.md`, open-kitty/doc-kitty). Based on
Common Docs v1.2 (MIT).
