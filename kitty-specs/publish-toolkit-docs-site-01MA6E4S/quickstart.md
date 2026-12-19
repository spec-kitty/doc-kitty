# Quickstart: build and check both sites locally

From the repository root, on Node `>=22.22.0` with pnpm:

```bash
pnpm install --frozen-lockfile

# Toolkit docs site (docs/ → site/dist), drafts off as on the live site
DK_PUBLISH_DRAFTS=off pnpm --filter site build
node src/scripts/assert-no-broken-links.mjs site/dist --base /doc-kitty \
  --site https://open-kitty.github.io --no-external-images

# Example site (example/docs → example/dist), now under /doc-kitty/example
DK_PUBLISH_DRAFTS=off pnpm build
node src/scripts/assert-no-broken-links.mjs example/dist --base /doc-kitty/example \
  --site https://open-kitty.github.io --no-external-images

# Docs sanity and unit tests
pnpm validate:docs && pnpm validate:links && pnpm test
```

The deploy job puts `site/dist` at the artifact root and `example/dist` under `example/`. It fails if `site/dist` already has an `example/` route.
