---
section: Fixed
---

- **The example docsite names its real address.** Before, the example site
  baked the former `spec-kitty.github.io` origin into its canonical links,
  sitemap, feeds, `llms.txt` and machine API, and the Markua showcase loaded an
  image from it. That domain has served nothing since the repositories moved to
  the `open-kitty` organisation. Now the site, the link gate and the build
  assertions use the `open-kitty.github.io` origin, and the edit, raw and
  install links point at the `open-kitty/doc-kitty` repository.
