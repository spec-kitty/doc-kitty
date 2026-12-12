---
section: Added
---

- **The Kitty Variation is staged as pack-ready doctrine (#467).** Before, no
  governance artifact stated the convention, and the `agents/` skills were its
  only guidance for agents. Now `doctrine/kitty-variation/` holds a styleguide,
  four procedures recast from those skills, a glossary context, `pack.yaml` and
  a verified `pack-manifest.yaml`. spec-kitty-open-packs can package it as is.
  `pnpm generate:doctrine` writes it from the vocabulary the validator enforces,
  and `pnpm validate:doctrine` checks it. A test fails when it drifts from that
  vocabulary, from `docs/context/convention.md` or from its version, or when
  `dockitty-read-pack` reports a warning. The hand-off is in
  [`doctrine/README.md`](doctrine/README.md).
