# Quickstart: Using Doc Kitty's skills (target behaviour)

In a project with `@open-kitty/doc-toolkit` installed:

```sh
# Claude Code
mkdir -p .claude/skills && cp -R node_modules/@open-kitty/doc-toolkit/skills/doc-kitty-* .claude/skills/
# Harnesses that read the shared root (Codex, Copilot, Gemini, Cursor, …)
mkdir -p .agents/skills && cp -R node_modules/@open-kitty/doc-toolkit/skills/doc-kitty-* .agents/skills/
```

Then ask your assistant, for example, "where are the docs for the deploy process?", and `doc-kitty-find` triggers.

It needs no Spec Kitty, Charter or MCP server. The skills run `pnpm exec dockitty-*` commands and link to the convention.

**Maintainer check:** `pnpm test` runs the drift gate (`src/tests/native-skills.test.ts`), and the consumption suite checks the tarball.
