---
section: Security
---

- **The toolkit no longer installs `astro-plantuml`, `glob` 10, `minimatch` 9 or
  `axios`.** Before, the toolkit depended on `astro-plantuml`, which brought in
  `glob` 10.5.0 and `minimatch` 9.0.9 with four open advisories
  (`GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-c859-jr93-m5j4`,
  `GHSA-g3hv-75wg-m249`) and no release that fixes them. Now, the toolkit requests
  each PlantUML diagram from the server itself. The rendered pages are the same.
  A failed render now names the server's reason, and a redirect from the server
  fails the render: set `DK_PLANTUML_SERVER_URL` to the final address. A build that reaches its
  PlantUML server through `HTTP_PROXY`/`HTTPS_PROXY` must set
  `NODE_USE_ENV_PROXY=1`. See
  [ADR-0090](docs/adr/0090-plantuml-render-in-the-toolkit.md).
