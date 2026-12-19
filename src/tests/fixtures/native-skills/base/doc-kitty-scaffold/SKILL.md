---
name: doc-kitty-scaffold
description: Scaffold the DocKitty docs/ structure. A minimal valid skill for the drift gate.
---

# Scaffolder fixture

```sh
pnpm exec dockitty-scaffold docs --sections context,architecture,guides
```

A section index carries `kind: Hub` and `type: Context`.

This skill summarises the
[convention](https://github.com/open-kitty/doc-kitty/blob/v{{version}}/docs/context/convention.md).

Doc Kitty skill, shipped in `@open-kitty/doc-toolkit` v{{version}}.
