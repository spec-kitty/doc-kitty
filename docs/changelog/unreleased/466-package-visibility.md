---
section: Documentation
---

- **The toolkit's package visibility is recorded, checked on each release, and
  stated in the install guides (#466).** Before, nothing recorded whether
  `@spec-kitty/doc-toolkit` was public or private on GitHub Packages, and the
  install guides said a reader might need access to `spec-kitty/doc-kitty`.
  Now [Releasing](docs/ops/releasing.md#package-visibility) records it as
  public (decided 2026-12-12), with a placeholder for the date an org owner
  verifies the setting. A new `visibility` job in the release workflow reads the
  visibility with the run's token and fails on a mismatch, or warns that it
  could not verify and points at the manual check. The README, the consumer
  setup guide and the install page say any `read:packages` token installs it.
  They say a workflow's `GITHUB_TOKEN` with `packages: read` is expected to
  work, including in pull requests from forks, but that this is not verified
  yet, so a PAT secret stays the fallback. The registry choice is unchanged. The MCP package's
  visibility (#408) is not decided yet.
