# Agent Skills

The DocKitty agent skills now live in [`../src/skills/`](../src/skills/) and
ship in the `@open-kitty/doc-toolkit` package:

- `doc-kitty-find`: locate the right `docs/` file, or the gap.
- `doc-kitty-write`: write substantive content for one `docs/` file.
- `doc-kitty-scaffold`: create the standard `docs/` structure.

They are based on Common Docs and add the Kitty twists and the toolkit's
`dockitty-*` commands. How a consumer installs them is in the consumer guide.

`doc-kitty-convert` is retired. To migrate an existing docs tree, follow
[`docs/guides/adopting.md`](../docs/guides/adopting.md).
