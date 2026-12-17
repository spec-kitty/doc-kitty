---
section: Added
---

- **The MCP server is published to GitHub Packages as `@open-kitty/doc-kitty-mcp` (#408).**
  Before, the server in `mcp/` was a private workspace package named
  `@spec-kitty/doc-kitty-mcp`, and the only way to run it was to build it from a
  doc-kitty checkout. Now it carries the toolkit's version and the release
  workflow publishes it with `@open-kitty/doc-toolkit` on every version tag.
  The `llms.txt` and `_links.mcp` pointers still send readers to the
  build-from-source steps until the first published version is confirmed.
