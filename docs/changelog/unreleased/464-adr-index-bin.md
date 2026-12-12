---
section: Added
---

- **The ADR index generator ships as the `dockitty-adr-index` bin (#464).**
  Before, a consumer called `scripts/generate-adr-index.mjs` by its path inside
  `node_modules`, which is internal layout, not a published interface. Now
  `dockitty-adr-index` rewrites the index, `--check` exits 1 when it is stale,
  and `--check-ids` exits 1 when two ADRs share an id, naming both files. The
  id rule comes from the charter's `adr.id`, so date-named ADRs in era folders
  are checked too (#356). It takes `--dir`, `--readme`, `--docs-root` and
  `--docs`, and a usage error exits 2 with the usage text, as the other gates
  do. That covers an unknown option, a missing value, `--check` with
  `--check-ids`, a folder or README that does not exist, a README with no
  table, and a malformed `adr.id`. The script path keeps working and runs
  the same command, so a call through it that passed an unknown option, which
  was ignored, or both modes, where `--check-ids` won, now exits 2. See
  [Consumer setup](docs/guides/consumer-setup.md).
