/**
 * The FULL registered order, every opt-in seam on: the Markdown processor pin,
 * the compressHTML pin, diagrams, directive owner
 * (glossary or markua), markua, glossary, gherkin codegen, gherkin fence stage,
 * then Starlight and the always-on tail. Update here when an integration is
 * added; the order tests pin against this one list. A literal on purpose:
 * deriving it from `defineDocKittyIntegrations` would make the order assertions
 * tautological.
 */
export const PINNED_FULL_INTEGRATION_ORDER: readonly string[] = [
  // Always first (ADR-0060, #119): pins Astro 7's Markdown processor to
  // `unified()` before any integration appends a remark/rehype plugin.
  'doc-kitty:markdown-processor',
  // Always on (#145, B11): `compressHTML: true`, operator decision 2026-10-18.
  'doc-kitty:compress-html',
  // Always on (ADR-0067): before diagrams, so the fence it adds reaches the diagram plugins.
  'doc-kitty:schematic',
  'doc-kitty:diagrams',
  'doc-kitty:remark-directive',
  'doc-kitty:markua',
  'doc-kitty:glossary',
  'doc-kitty:gherkin',
  'doc-kitty:gherkin-fence',
  // Opt-in (#250, ADR-0068): last before Starlight, so `remarkAsides` sees its directives.
  'doc-kitty:github-alerts',
  '@astrojs/starlight',
  'doc-kitty:draft-publication',
  // Always on (ADR-0071): after draft-publication, whose setup records DK_PUBLISH_DRAFTS.
  'doc-kitty:legacy-html-redirects',
  'doc-kitty:route-shaping',
  'doc-kitty:toc-rail',
  'doc-kitty:lightbox',
  'doc-kitty:content-graph',
  // Opt-in evidence index (#401, `tomAnnex: true`); it injects its route only for a classified site.
  'doc-kitty:tom-annex',
  // Always on (ADR-0086): file-gated inside, so it calls no hook without a catalog.
  'doc-kitty:subprocessors',
  // Always on unless `pageFormats.atom` is false (page-chrome FR-020); before served-surfaces.
  'doc-kitty:page-atom',
  'doc-kitty:served-surfaces',
  'doc-kitty:deck-split',
  'doc-kitty:single-h1',
  'doc-kitty:base-absolute-links',
  '@astrojs/sitemap',
  'doc-kitty:sitemap-order',
  'doc-kitty:okf-export',
  'doc-kitty:manifest',
  'doc-kitty:favicon',
  'doc-kitty:sidebar-icons',
];

/** The opt-in seams, each absent on the plain path (all before Starlight, except the evidence index). */
const OPT_IN_SEAMS: readonly string[] = [
  'doc-kitty:diagrams',
  'doc-kitty:remark-directive',
  'doc-kitty:markua',
  'doc-kitty:glossary',
  'doc-kitty:gherkin',
  'doc-kitty:gherkin-fence',
  'doc-kitty:github-alerts',
  'doc-kitty:tom-annex',
];

/**
 * The plain path (no theme, diagrams, glossary, markua or gherkin): the full
 * order minus the opt-in seams.
 */
export const PINNED_INTEGRATION_ORDER: readonly string[] = PINNED_FULL_INTEGRATION_ORDER.filter(
  (n) => !OPT_IN_SEAMS.includes(n),
);

/** The same order without the third-party integrations (`doc-kitty:*` only). */
export const PINNED_DOC_KITTY_ORDER: readonly string[] = PINNED_INTEGRATION_ORDER.filter((n) =>
  n.startsWith('doc-kitty:'),
);
