---
section: Documentation
---

- **The release runbook records that the visibility check reads the setting
  (#466).** Before, [Releasing](docs/ops/releasing.md#package-visibility) said
  the release workflow's `GITHUB_TOKEN` might be refused when it reads the
  package's visibility. Now it records that a non-publishing rehearsal on
  2026-12-12 read `@spec-kitty/doc-toolkit` as public with that token, so the
  warning and the manual check are only a fallback. Installing with another
  repository's `GITHUB_TOKEN`, including from fork pull requests, is still not
  verified.
