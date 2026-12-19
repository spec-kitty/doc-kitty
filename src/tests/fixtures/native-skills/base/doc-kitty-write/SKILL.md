---
name: doc-kitty-write
description: Write a DocKitty file. A minimal valid skill for the drift gate.
---

# Writer fixture

Required: `title`, `description`, `doc_status` (`draft` unless told
otherwise), `updated` and `kind` (`How-To`, `Reference`, `Hub`, …).

After an ADR, run `pnpm exec dockitty-adr-index` instead of editing `adr/README.md`.

Write `stale_after` only when inferable. Suggested durations, advisory: they
follow Common Docs specification v1.2 (MIT): `security/*` `updated` + 6 months.

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v{{version}}.
