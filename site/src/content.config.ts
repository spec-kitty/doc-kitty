import { defineCollection } from 'astro:content';
import {
  docKittyDocsSchema,
  docKittyDocsLoader,
  docKittyBibliographySchema,
  docKittyBibliographyLoader,
  docKittyToolsSchema,
  docKittyToolsLoader,
} from '@open-kitty/doc-toolkit/schema';
import { fileURLToPath } from 'node:url';
// The ONE changelog loader, shared with the example site (#192), imported
// rather than copied. It stays in example/src because the example consumes
// the toolkit only through its published package, like an adopter. Moving the
// loader into src/lib would break that, and exporting it would add public API.
// Its own imports resolve from example/node_modules, so this site needs the
// workspace's full install (`pnpm install --frozen-lockfile`, as in
// .github/actions/build-site); a filtered `--filter site...` install is not
// enough.
import { withRepoChangelog } from '../../example/src/changelog-loader';

// The docs collection Starlight expects plus the two citation-catalog data
// collections (ADR-0018), reading the repository's `docs/` tree (ADR-0092).
export const collections = {
  docs: defineCollection({
    // `changelog/releases` shows the repository's CHANGELOG.md, rendered at
    // build time, with the pending fragments as [Unreleased] (ADR-0072).
    loader: withRepoChangelog(docKittyDocsLoader({ base: '../docs' }), {
      changelogPath: fileURLToPath(new URL('../../CHANGELOG.md', import.meta.url)),
      entryId: 'changelog/releases',
      repoBlobBase: 'https://github.com/open-kitty/doc-kitty/blob/main/',
      repoRawBase: 'https://raw.githubusercontent.com/open-kitty/doc-kitty/main/',
      fragmentsDir: fileURLToPath(new URL('../../docs/changelog/unreleased', import.meta.url)),
    }),
    schema: docKittyDocsSchema(),
  }),
  bibliography: defineCollection({
    loader: docKittyBibliographyLoader({ path: '../docs/_meta/bibliography.yaml' }),
    schema: docKittyBibliographySchema(),
  }),
  tools: defineCollection({
    loader: docKittyToolsLoader({ path: '../docs/_meta/tools.yaml' }),
    schema: docKittyToolsSchema(),
  }),
};
