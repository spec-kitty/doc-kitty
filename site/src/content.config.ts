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
// The ONE changelog loader, shared with the example site (#192). It is not a
// toolkit export: both sites are this repository's own, so they share the
// source file rather than copy it.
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
