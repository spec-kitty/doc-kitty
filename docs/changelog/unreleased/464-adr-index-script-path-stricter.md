---
section: Changed
---

- **`scripts/generate-adr-index.mjs` rejects a command line it used to accept
  (#464).** Before, the script ignored an unknown option, ran only
  `--check-ids` when given both `--check` and `--check-ids`, and failed with a
  stack trace on a missing ADR folder or README. Now it runs the same command
  as `dockitty-adr-index`, so each of these exits 2 with a message and, for an
  argument mistake, the usage text. A stale `--check` names the command that
  fixes it: `dockitty-adr-index` from an installed package, the script path in
  a checkout. Calls with the documented options are unchanged. See
  [Consumer setup](docs/guides/consumer-setup.md).
