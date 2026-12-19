---
name: doc-kitty-find
description: Find the DocKitty file for a question. A minimal valid skill for the drift gate.
---

# Finder fixture

Map the question to one of the thirteen sections in the section registry.
A section index is `README.md`, or `index.md` when `indexBasename` says so.
Query `GET /api/index.json`, then `GET /api/pages/<id>.json` for one page.
Pages stay `doc_status: draft` until reviewed. Then run
`pnpm exec dockitty-validate-frontmatter docs`.
Where `@spec-kitty/doc-kitty-mcp` is installed, it serves the same corpus.
See the [convention](https://github.com/open-kitty/doc-kitty/blob/v{{version}}/docs/context/convention.md).

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v{{version}}.
