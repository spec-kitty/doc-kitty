# DocKitty — Example Site

A minimal, deployable docsite built with
[`@open-kitty/doc-toolkit`](../src). Use it as the starting point for your own
documentation, or just to see the [convention](../docs/context/convention.md) in
action. It is published at
[open-kitty.github.io/doc-kitty/example/](https://open-kitty.github.io/doc-kitty/example/),
under the toolkit's own documentation at
[open-kitty.github.io/doc-kitty/](https://open-kitty.github.io/doc-kitty/).

## Installation

### In this monorepo

```sh
corepack enable          # provides pnpm
pnpm install             # installs the workspace (toolkit is linked)
pnpm --filter example dev
```

### As a standalone docs repo

1. Copy the contents of this `example/` directory to your new repo's root.
2. Install the toolkit from GitHub Packages, with its peers, as
   [Consumer setup](https://open-kitty.github.io/doc-kitty/guides/consumer-setup/)
   describes (the registry needs a token with `read:packages`).
3. Edit `astro.config.mjs`: set the `OWNER` / `REPO` constants at the top (they
   drive `site`, `base` and the GitHub links) plus `title`, and set `SUBPATH` to
   `''`: it puts this repository's copy under `/example/` and your site needs
   none. The constants ship pointing at this repo, not at a placeholder — a
   literal `OWNER` would publish a canonical URL and sitemap that 404.
4. Replace `docs/**` with your own DocKitty tree (or run the
   `scaffold.mjs` script to generate the empty structure), following the
   [convention](../docs).

## Commands

| Command            | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `pnpm dev`         | Local dev server with hot reload.                                   |
| `pnpm build`       | Static build to `dist/` — site + `sitemap-index.xml` + `rss.xml` + `llms.txt` + `/api/*.json`. |
| `pnpm preview`     | Serve the built `dist/` locally.                                    |
| `pnpm validate`    | Validate `src/content/docs` frontmatter against the convention.     |

## Layout

```
example/
├── astro.config.mjs          # wires in the toolkit preset (site/base here)
├── docs/**                   # your DocKitty tree (README = section index)
├── src/
│   ├── content.config.ts      # docs collection: toolkit loader (base: docs) + schema
│   └── pages/
│       ├── rss.xml.ts         # -> rssRoute
│       ├── llms.txt.ts        # -> llmsTxtRoute
│       └── api/
│           ├── index.json.ts          # -> agentIndexRoute
│           └── pages/[...slug].json.ts # -> agentPageRoute
└── public/                    # static assets
```

## Deployment

This site deploys to GitHub Pages via
[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml). Set your
`site`/`base` in `astro.config.mjs`, enable **Pages → GitHub Actions** in repo
settings, and push. See
[Deploy to GitHub Pages](./src/content/docs/how-to/deploy-to-github-pages.md).
