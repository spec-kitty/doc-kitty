---
section: Changed
---

- **The toolkit's own documentation is published at `/doc-kitty/` (#501).**
  Before, `https://open-kitty.github.io/doc-kitty/` served only the example, and
  the install, adoption and release guides in `docs/` could be read only from a
  checkout. Now the toolkit docs are the site root, and the example moves to
  `/doc-kitty/example/`. Old example URLs are not redirected. The install guide
  is [Consumer setup](docs/guides/consumer-setup.md), the only one. See
  [ADR-0092](docs/adr/0092-publish-the-toolkit-docs-site.md).
