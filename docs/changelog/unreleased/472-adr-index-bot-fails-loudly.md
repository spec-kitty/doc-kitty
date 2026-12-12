---
section: Changed
---

- **The ADR index workflow fails when it cannot open its PR (#472).** Before,
  when GitHub Actions was not allowed to create pull requests, the workflow
  pushed the regenerated table to `ci/adr-index`, warned and passed. Nobody saw
  the warning, and the table on `main` lagged by twelve ADRs. Now the run fails
  with an error that names the setting a repository admin must turn on, *Allow
  GitHub Actions to create and approve pull requests*, and its summary links
  the compare page. Its permissions moved from the workflow to its one job:
  `contents`, `pull-requests` and `actions`, each `write`. See
  [Activating and operating CI/CD](docs/ops/ci-cd.md).
