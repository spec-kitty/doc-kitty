/**
 * Starlight configuration preset for DocKitty.
 *
 * `defineDocKittyIntegrations()` returns the Astro integrations array a docs
 * site needs: Starlight (themed, with the convention's head links and the six
 * chrome carriers) plus `@astrojs/sitemap` (with the draft-exclusion filter). A
 * site's `astro.config.mjs` spreads it and can override anything.
 *
 * M2 (ADR-0013/0015) adds an optional `theme`: `defineDocKittyIntegrations({
 * theme })` resolves the `default → brand → consumer` merge (WP01's
 * `resolveTheme`), emits the generated token sheet + `--dk-*→--sl-*` bridge
 * (`emitTokenSheet`, delivered as a virtual CSS module by the manifest
 * integration), and layers brand/consumer `customCss` AFTER it (seam 2). With NO
 * theme the call is byte-compatible with M1 — the single static `theme.css`
 * `customCss` entry and no generated sheet (NFR-002). The `components` map stays
 * the six carriers in both cases (seam 3, ADR-0063); theme `assets` ride Starlight-native
 * `logo`/`favicon`/`title`, never a components override (ADR-0015 decision 4/5).
 */
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import type { StarlightUserConfig } from '@astrojs/starlight/types';
import type { IndexBasenameOption } from './metadata.js';
import {
  resolveSectionRegistry,
  registryToSidebar,
  BUILD_GENERATED_SECTION_IDS,
} from './sections.js';
import { resolveTheme, DEFAULT_TOKEN_SHEET, type DocKittyTheme } from './theme.js';
import {
  ROUTE_MIDDLEWARE,
  routeShapingIntegration,
  sitemapDraftFilter,
  type RouteShapingOptions,
} from './integrations/route-shaping.js';
import { draftPublicationIntegration } from './integrations/draft-publication.js';
import { legacyHtmlRedirectsIntegration } from './integrations/legacy-html-redirects.js';
import {
  gherkinIntegration,
  gherkinFenceIntegration,
  resolveGherkinOptions,
} from './integrations/gherkin.js';
import { glossaryIntegration } from './integrations/glossary.js';
import { markuaIntegration } from './integrations/markua.js';
import { githubAlertsIntegration } from './integrations/github-alerts.js';
import { diagramsIntegration, resolveDiagramMode } from './integrations/diagrams.js';
import { schematicIntegration } from './integrations/schematic.js';
import { compressHtmlIntegration } from './integrations/compress-html.js';
import {
  deckSplitIntegration,
  singleH1Integration,
  baseAbsoluteLinksIntegration,
  directiveIntegration,
  markdownProcessorIntegration,
} from './integrations/markdown-pipeline.js';
import { tocRailIntegration } from './integrations/toc-rail.js';
import { lightboxIntegration } from './integrations/lightbox.js';
import { contentGraphIntegration } from './integrations/content-graph.js';
import { tomAnnexIntegration } from './integrations/tom-annex.js';
import { subprocessorsIntegration } from './integrations/subprocessors.js';
import { pageAtomIntegration } from './integrations/page-atom.js';
import { servedSurfacesIntegration } from './integrations/served-surfaces.js';
import { sidebarIconsIntegration } from './integrations/sidebar-icons.js';
import { validateChromeOptions, type ChromeOptionsInput, type ChromeSidebarInput } from './chrome-options.js';
import { pdfDocumentNames, resolvePdfOptions, resolvePrintLayer, validatePdfOptions, type PdfOptionsInput } from './pdf-options.js';
import { printRouteIntegrations } from './integrations/print-route.js';
import { createBuildState } from './build-state.js';
import type { DocKittyGherkinOption } from './integrations/shared.js';
import { docKittyManifest, THEME_CSS_MODULE_ID } from './manifest.js';
import { docKittyFavicon, faviconHref } from './favicon.js';
import sitemapOrderIntegration from './sitemap-order.js';
import { okfExportIntegration } from './okf-export/integration.js';
import { DOC_KITTY_I18N_PLUGIN } from './i18n-plugin.js';
import { PRE_PAINT_SCRIPT } from './toc-rail/pre-paint.js';
import { normalizeIndexBasenames } from './vocabulary-core.mjs';
import { isGlossaryActive } from './glossary/load.js';
import { validateIndexBasenames } from './gherkin/options.mjs';
import { assertExcludedFoldersExist, excludedFoldersFor, normalizeExcludedFolders, walkMarkdownPaths } from './docs-walk.mjs';
import {
  PLANTUML_ALLOW_EXTERNAL_ENV,
  PLANTUML_CANARY_PORT,
  describeDeclared,
  resolvePlantumlAllowExternal,
} from './plantuml-external.mjs';
import { toPublication } from './integrations/openapi-publish.js';
import { writePublication } from './openapi/publication.js';
import { normaliseOpenApiOptions, type OpenApiOptions } from './openapi/options.mjs';
import { resolvePacksOptions } from './packs/options.mjs';
import { isChildCap } from './child-cap.js';
import { marksGroupIndex } from './consumer-sidebar.js';

/** The attribute that marks a group's index link in a sidebar you write (ADR-0091). */
export { GROUP_INDEX_ATTR } from './route-shaping.js';
import { materialiseOpenApiSpecs, composeSitemapPredicates, unregisterSitemapPredicate } from './openapi/materialise.mjs';
// The sitemap seams of the plan's parallel-edit registry (`sitemapPredicates`
// and `composeSitemapPredicates`) live in materialise.mjs, dependency-light, so
// a module pushing to them never pulls this file's Starlight imports in. They
// are deliberately NOT re-exported from this public surface: WP05 registers its
// predicate from `openApiPlugin` (adapters.ts, importing materialise.mjs
// directly — its commit documents the deviation from the registry's file
// column), so the config surface keeps only `defineDocKittyIntegrations`'s
// runtime exports (pinned by tests/config-invariants.test.ts).
import {
  openApiCollisionMessage,
  openApiPlugins,
  openApiSidebarGroups,
  starlightDefaultSidebar,
} from './openapi/adapters.js';
import {
  DK_CHROME_OPTIONS_ENV,
  DK_PDF_OPTIONS_ENV,
  DK_TOM_ANNEX_ENV,
  DK_DOCS_ROOT_ENV,
  DK_EXCLUDE_ENV,
  DK_GHERKIN_RESULTS_ENV,
  DK_INDEX_BASENAME_ENV,
  DK_MARKUA_ENV,
  DK_OPENAPI_ENV,
  DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV,
  clearInternalEnv,
  setInternalEnv,
} from './internal-env.mjs';

/**
 * Internal cross-boundary signal (integration → standalone routes), NOT a public
 * API. `defineDocKittyIntegrations` resolves `docsDir` to an absolute path and
 * publishes it here at setup; the discovery routes' `docsRoot()` PREFERS it so the
 * sitemap filter and the llms.txt/RSS/agent-index routes resolve the section
 * registry from the SAME root (F3/F5 — closes #22's cross-surface split, where a
 * consumer with `docsDir` ≠ the loader `base` could otherwise filter against two
 * different `sections.yaml` files). Deliberately un-exported from `index.ts`: it is
 * a runtime handoff between two config surfaces, never something a consumer sets.
 */
export { DK_DOCS_ROOT_ENV };

/**
 * Internal handoff of the site's index names (FR-007), written by
 * `defineDocKittyIntegrations` as a JSON `string[]` and read by the docs loader
 * (`schema.ts`, which must not import this module) and by the CLIs that evaluate
 * the site config (`scripts/site-index-names.mjs`). Adopters never set it: the
 * `indexBasename` option of the integration is the one place to say it.
 */
export { DK_INDEX_BASENAME_ENV };

/** The object form of {@link DocKittyOptions.sidebar} (#161). */
export interface DocKittySidebarOptions {
  /** Label of a group's index entry that repeats the group label; a non-empty string. */
  indexLabel?: string;
  /** Whether generated groups start collapsed. Default `true`. */
  collapsed?: boolean;
  /** Make a group's label the link to its index page. Default `false`; refused together with `indexLabel`. */
  titleIsIndex?: boolean;
  /**
   * The sidebar child cap (#341): a hub with more published children than this
   * shows its index link and one entry to the hub instead. A positive whole
   * number; default 50. A section's `sidebar.childCap` and a hub's
   * `sidebar_child_cap` frontmatter win over it.
   */
  childCap?: number;
  /** Label of the capped entry; `{count}` is replaced. Wins over the `dockitty.sidebar.cappedEntry` UI string. */
  cappedLabel?: string;
}

/** The keys of the object form of `sidebar`, as error messages list them. */
const SIDEBAR_KEYS = 'indexLabel, collapsed, titleIsIndex, childCap or cappedLabel';

/** Validate the `hub` option (#342) eagerly, so a bad value throws before any hook runs. */
function parseHubOption(hub: DocKittyOptions['hub']): { pageSize: number | undefined } {
  if (hub === undefined) return { pageSize: undefined };
  if (hub === null || typeof hub !== 'object' || Array.isArray(hub)) {
    throw new Error('[dk-config] hub must be a mapping');
  }
  const { pageSize, ...unknown } = hub as { pageSize?: unknown } & Record<string, unknown>;
  const [extra] = Object.keys(unknown);
  if (extra !== undefined) throw new Error(`[dk-config] unknown key "${extra}" under hub; expected pageSize`);
  if (pageSize !== undefined && !isChildCap(pageSize)) {
    throw new Error('[dk-config] hub.pageSize must be a positive whole number');
  }
  return { pageSize: pageSize as number | undefined };
}

/**
 * Split the `sidebar` option into the consumer's Starlight sidebar (array) and
 * the generated-sidebar options (object), validating the latter eagerly.
 */
function splitSidebarOption(sidebar: DocKittyOptions['sidebar']): {
  starlightSidebar: StarlightUserConfig['sidebar'];
  indexLabel: string | undefined;
  childCap: number | undefined;
  cappedLabel: string | undefined;
  chrome: ChromeSidebarInput;
} {
  if (sidebar === undefined || Array.isArray(sidebar)) {
    return {
      starlightSidebar: sidebar as StarlightUserConfig['sidebar'],
      indexLabel: undefined,
      childCap: undefined,
      cappedLabel: undefined,
      chrome: {},
    };
  }
  if (typeof sidebar !== 'object' || sidebar === null) {
    throw new Error(`[dk-config] sidebar must be a Starlight sidebar array or an object with ${SIDEBAR_KEYS}`);
  }
  const { indexLabel, collapsed, titleIsIndex, childCap, cappedLabel, ...unknown } =
    sidebar as DocKittySidebarOptions & Record<string, unknown>;
  const [extra] = Object.keys(unknown);
  if (extra !== undefined) {
    throw new Error(`[dk-config] unknown key "${extra}" under sidebar; expected ${SIDEBAR_KEYS}`);
  }
  if (childCap !== undefined && !isChildCap(childCap)) {
    throw new Error('[dk-config] sidebar.childCap must be a positive whole number');
  }
  if (cappedLabel !== undefined && (typeof cappedLabel !== 'string' || cappedLabel.trim() === '')) {
    throw new Error('[dk-config] sidebar.cappedLabel must be a non-empty string');
  }
  if (indexLabel !== undefined && (typeof indexLabel !== 'string' || indexLabel.trim() === '')) {
    throw new Error('[dk-config] sidebar.indexLabel must be a non-empty string');
  }
  if (collapsed !== undefined && typeof collapsed !== 'boolean') {
    throw new Error('[dk-config] sidebar.collapsed must be a boolean');
  }
  if (titleIsIndex !== undefined && typeof titleIsIndex !== 'boolean') {
    throw new Error('[dk-config] sidebar.titleIsIndex must be a boolean');
  }
  // FR-009: with the group label as the index link there is no index entry to label.
  if (titleIsIndex === true && indexLabel !== undefined) {
    throw new Error('[dk-config] sidebar.titleIsIndex and sidebar.indexLabel cannot be set together: a group whose title is its index has no index entry to label');
  }
  return {
    starlightSidebar: undefined,
    indexLabel,
    childCap,
    cappedLabel,
    chrome: {
      ...(collapsed !== undefined ? { collapsed } : {}),
      ...(titleIsIndex !== undefined ? { titleIsIndex } : {}),
    },
  };
}

/** The `packs` option (#330, ADR-0079 D2); see `DocKittyOptions.packs`. */
export interface DocKittyPacksOption {
  /** The consumer's charter pin file (YAML with a `commit` key), relative to the site root. */
  charterLock?: string;
  /** Another packs-contract snapshot directory with its own `contract.lock.json`. */
  contract?: string;
}

export interface DocKittyOptions {
  /** Site title shown in the header. */
  title: string;
  /** Optional tagline / description. */
  description?: string;
  /** Social + repo links, forwarded to Starlight. */
  social?: StarlightUserConfig['social'];
  /**
   * Sidebar config. An ARRAY is a Starlight sidebar written by the consumer and
   * is used as written (never reshaped). In it, a group's first link marked with
   * `attrs: { 'data-dk-group-index': '' }` is shown as the group's label, linking
   * to that page (ADR-0091). Omit it to let Starlight autogenerate
   * from the tree. An OBJECT configures the generated sidebar instead:
   * `indexLabel` sets the label of a group's index entry that repeats the group
   * label (#161) and wins over the `dockitty.sidebar.indexLabel` UI string
   * (default "Overview"); `collapsed` sets whether groups start collapsed
   * (default `true`); `titleIsIndex` makes a group's label the link to its index
   * page (default `false`), and setting it with `indexLabel` throws.
   */
  sidebar?: StarlightUserConfig['sidebar'] | DocKittySidebarOptions;
  /**
   * Hub settings (#342). `pageSize` is the listing page size of every hub over
   * its sidebar child cap: such a hub lists that many children on its own page
   * and the rest on `/<hub>/page/N/`. A positive whole number; default 50. A
   * section's `hub.pageSize` and a hub's `hub_page_size` frontmatter win over it.
   */
  hub?: { pageSize?: number };
  /**
   * Directory (relative to the site root) holding the Common Docs tree — the
   * source of truth for which pages are drafts. Defaults to the convention's
   * `docs/`, matching `docKittyDocsLoader`'s default.
   *
   * INVARIANT: this MUST equal the `base` passed to `docKittyDocsLoader` in
   * `content.config`. The registry-driven sidebar prefixes each autogenerate
   * directory with this value to line up with Starlight's loader-base-relative
   * route paths (see {@link SidebarAutogenGroup}); if `docsDir` and the loader
   * `base` diverge, every nav group silently renders empty. It must be a plain
   * root-relative path (not absolute); Astro's `root` must be the project root.
   */
  docsDir?: string;
  /**
   * The site's Astro `base` (path prefix, e.g. `/doc-kitty`). The sitemap draft
   * filter strips it from each page's pathname before comparing routes, so the
   * comparison is ANCHORED to the exact doc route (not a suffix match). Pass the
   * SAME value as `astro.config`'s `base`. Defaults to `/` (no prefix).
   */
  base?: string;
  /** Escape hatch: deep overrides merged over the Starlight defaults. */
  starlight?: Partial<StarlightUserConfig>;
  /**
   * Optional theme: the `default → brand → consumer` layer resolved by WP01's
   * `resolveTheme`. Omit for the byte-compatible M1 path (single static
   * `theme.css`, no generated sheet). Providing a theme emits the merged token
   * sheet + bridge and layers brand/consumer `customCss` after it (seam 2). Note
   * the `components` map is FIXED at the six carriers regardless of theme (seam
   * 3, ADR-0063); the `starlight` escape hatch cannot add a seventh carrier
   * override.
   */
  theme?: DocKittyTheme;
  /**
   * `false` (default): diagram blocks are shown as code, not drawn. A
   * ```mermaid or ```plantuml fence renders as a plain code block. `false` does
   * not mean "render in the browser"; the render mode is picked separately, by
   * `DK_DIAGRAM_BUILD_RENDER` or Chromium auto-detection ({@link resolveDiagramMode}).
   *
   * Opt-in Mermaid + PlantUML diagrams (M5, ADR-0023/0024/0040; FR-001).
   * **Default off** — with it absent or `false` the integrations array carries
   * ZERO diagram cost: no diagram integration, no markdown plugins, no injected
   * render module (a diagram-free site stays byte-identical). Set `true` to wire
   * the full seam: the WP02 `diagramMeta` (remark) + `diagramFigure` (rehype)
   * plugins that turn a `%%`-annotated ```mermaid fence into an accessible
   * `<figure>`, plus, per the resolved mode, EITHER the build-time renderers
   * (build: Mermaid and PlantUML to inline SVG, no client script) OR the single
   * client render owner (`diagram-render.client`) injected page-wide (client:
   * Mermaid only; a ```plantuml fence stays code).
   */
  diagrams?: boolean;
  /**
   * Declares whether the PlantUML service may make external connections for
   * URL includes (#268, ADR-0074). Unset: sandbox (the default). A non-empty
   * list of http(s) URL prefixes ending in "/": allowlist mode. 'internet':
   * internet mode. DK_PLANTUML_ALLOW_EXTERNAL overrides it. The toolkit never
   * configures the service; it declares and the include check verifies.
   */
  plantumlAllowExternal?: readonly string[] | 'internet';
  /**
   * Opt-in Markua syntax support (ADR-0030; FR-005/006/007/011). **Default off** —
   * the byte-identical twin of `diagrams: false`. With it absent or `false` the
   * whole Markua seam is omitted: no `remark-directive` owner (unless the glossary
   * needs it), no `markuaNormalise → markuaAttributes → markuaCallouts` remark
   * stage, no `markuaFigure`/`markuaTocDemote` rehype stage, so a Markua-free site
   * stays byte-identical (NFR-001). Set `true` to wire the full seam; WP10 flips it
   * on for the example.
   */
  markua?: boolean;
  /**
   * Opt-in GitHub alert blockquotes (#250, ADR-0068). **Default off**, so a site
   * that leaves it unset renders byte-identically. Set `true` to render a
   * top-level blockquote that opens with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`,
   * `[!WARNING]` or `[!CAUTION]` as the matching native Starlight aside (note,
   * tip, note titled "Important", caution titled "Warning", danger titled
   * "Caution"). Plain blockquotes and unknown `[!X]` markers are untouched, and
   * the pass is a no-op on `kind: Presentation` pages.
   */
  githubAlerts?: boolean;
  /**
   * Opt-in evidence index (#401, operator ruling on #455). **Default off.** Set
   * `true` (only the boolean `true`; any other value means off) to build `/api/tom-annex.json`, which lists, per measure of the
   * measures catalog, the published pages classified with `tom_classification`
   * and the measures none evidences. With it on, the index is linked from
   * `api/index.json` as `_links.tomAnnex` and copied into the OKF export; a site
   * with no published classified page still builds nothing. Evidence index, not
   * the contractual annex: see `docs/guides/tom-annex.md`.
   */
  tomAnnex?: boolean;
  /**
   * Opt-in Gherkin (ADR-0046, widened by ADR-0051). **Default off**, the
   * byte-identical twin of `diagrams: false`. With it absent the integrations
   * array carries ZERO Gherkin cost: no `doc-kitty:gherkin` (codegen) or
   * `doc-kitty:gherkin-fence` (in-page stage) integration, no markdown plugins,
   * and the registry sidebar's `generatedIds` stay the default seed.
   *
   * Two forms:
   *  - `true`: Gherkin fences only (ADR-0051): a ```` ```gherkin ```` fence on a
   *    docs page renders as a structured scenario. There are no include roots,
   *    so a `::gherkin{src=…}` include is refused (set `includeRoots` or
   *    `sources` to allow includes). No generated pages, no `behaviour` section.
   *  - an object: the same, tuned by the keys below. Setting `sources` ALSO turns
   *    on generated feature pages (ADR-0046): `sources` is walked for `*.feature`
   *    in `astro:config:setup` and one `kind: Specification` page per feature
   *    (plus directory hubs) is codegen'd into `<docsDir>/<section>/`, before the
   *    content-layer glob runs.
   *
   * Why an explicit option and NOT presence detection like the glossary: the
   * glossary has ONE canonical file (`.contextive/definitions.yaml`), so its
   * presence is an unambiguous signal. `.feature` files have no canonical location
   * (`features/`, `tests/features/`, `src/test/resources/…`), so presence cannot be
   * inferred safely; the consumer names the directories.
   *
   * Turning generated pages OFF (removing `sources` or the option) FREEZES the
   * committed pages rather than deleting them: with no integration registered
   * nothing prunes `<section>/`, so the last generated output keeps rendering as
   * ordinary content until it is deleted by hand. Only an active run removes pages
   * whose source is gone.
   *
   * Misconfiguration is build-fatal (`[dk-gherkin]` errors): any value other than
   * `true` or an object, an unknown key, a non-boolean `fences`, `includeRoots`
   * that are not relative paths, `section`, `allowEmpty` or `titles` without `sources`; with
   * `sources`, `sources` must be a non-empty string array, `section` a single safe
   * path segment that is not another generator's section (e.g. `glossary`), and a
   * malformed `.feature` fails `config:setup` with `file:line:col`.
   */
  gherkin?: DocKittyGherkinOption;
  /**
   * Kitty packs (#330, ADR-0079 D2). This version accepts the two
   * contract-pinning keys only; pack pages and their keys (`sources`, `section`,
   * `include`, `exclude`, …) arrive with #338.
   *
   *  - `charterLock`: the consumer's pin file, a YAML file whose `commit` key
   *    names the charter commit its packs are proven against (open-packs'
   *    `charter.lock.yaml`). A mismatch with the contract doc-kitty reads with is
   *    a warning, and both commits are recorded.
   *  - `contract`: another packs-contract snapshot directory in the vendored
   *    layout, with its own `contract.lock.json`; its lock is checked at config
   *    time.
   *
   * Relative paths resolve against the site root. Validated eagerly; an error is
   * build-fatal with a `[dk-packs]` prefix.
   */
  packs?: DocKittyPacksOption;
  /**
   * The section-index basename(s) (FR-001/FR-002, D-01). Defaults to
   * `"README"` only — byte-identical to today's behaviour (NFR-003). This is
   * the ONE place to set it: the docs loader and the `dockitty-*` CLIs read the
   * value from here (FR-007), so `docKittyDocsLoader` needs no `indexBasename`
   * of its own, and one that disagrees is a build error.
   */
  indexBasename?: IndexBasenameOption;
  /**
   * Docs folders to leave out of the site (ADR-0070): paths relative to
   * `docsDir`, such as `['archive', 'plans/engineering-notes']`. Nothing under
   * them is loaded, routed, listed in the sidebar, the sitemap, the feeds,
   * `llms.txt`, the agent API or search, or checked by the `dockitty-*` gates,
   * and a link into one is reported as "excluded from the site". Each entry must
   * name an existing folder with its exact letter case; glob patterns are not
   * accepted. Absent or `[]` changes nothing. Set it here only: the loader and
   * the CLIs read it from here.
   */
  exclude?: string[];
  /**
   * Opt-in OpenAPI reference pages (mission openapi-reference-pages, FR-001..FR-012).
   * Each `specs` entry is rendered at build time as reference pages in the site
   * frame, at `<base>/<section>/<label>/`, and published as a byte-identical raw
   * document beside them. Absent, the option contributes nothing: no plugin, no
   * sidebar group, no peer loaded (FR-010).
   *
   * `renderer` is required: install the optional peers `starlight-openapi` and
   * `@astrojs/markdown-satteri` at the versions in `peerDependencies`, then
   * `import starlightOpenAPI from 'starlight-openapi'` in `astro.config` and pass
   * `renderer: starlightOpenAPI`. The toolkit never imports either peer itself.
   *
   * `section` defaults to `reference/api`; `api/` is reserved for the agent API.
   * Each spec needs `path` (relative to the site root), `label` (the address
   * segment; lower-cased, `a-z0-9._-`) and `released` (an unreleased version shows
   * the text "unreleased"). Misconfiguration is build-fatal with a `[dk-openapi]`
   * error that names the entry; a route that collides with an authored page fails
   * through the route-collision report. The generated sidebar groups are appended
   * to the site `sidebar`; with the `starlight.sidebar` escape hatch, nothing is
   * added (place them yourself). A site with no `sidebar` (and no section
   * registry) keeps Starlight's own tree: it is written out as one group named
   * after the docs root's first segment (`docs`), and the API groups follow it.
   */
  openapi?: OpenApiOptions;
  /**
   * Old `.html` URLs to keep working after a move from an `.html`-URL generator
   * such as DocFX (issue #249, ADR-0071): `{ '/guides/a.html': '/guides/a/' }`.
   * Sources and targets are site paths WITHOUT the base; a target may also be an
   * absolute URL. Each entry is written after the build as a flat meta-refresh
   * page at `<dist>/<source>` (`noindex`, canonical to the target, absent from
   * the sitemap, `llms.txt` and the agent API), the file a static host such as
   * GitHub Pages serves for that exact URL. Chains inside the map are flattened.
   * `/x/index.html -> /x/` is accepted and needs no file while `/x/` is a page.
   *
   * Astro's own `redirects` must not carry `.html` keys: the build refuses them
   * and names this option. `generate-legacy-redirects.mjs` builds the mechanical
   * map from a committed list of the old site's URLs.
   */
  legacyHtmlRedirects?: Record<string, string>;
  /** Whether a page's metadata blocks start collapsed. Default `true`. */
  metadataBlocks?: ChromeOptionsInput['metadataBlocks'];
  /**
   * The footer's group of links to the site's machine-readable surfaces. On by
   * default, labelled "Machine-readable". `{ label }` renames it; `false` removes it.
   */
  footer?: ChromeOptionsInput['footer'];
  /** The per-page formats. `atom` is the per-page Atom entry, default `true`. */
  pageFormats?: ChromeOptionsInput['pageFormats'];
  /**
   * Where the site's sources are hosted, for a page's source link. Unset means no
   * source link. `provider`, `repo` (owner/name) and `branch` are all required;
   * `siteDir` is the repo-relative folder of the site, when it is not the repo root.
   */
  repository?: ChromeOptionsInput['repository'];
  /**
   * The "Print / Save as PDF" control on every page (ADR-0081, #379): it prints the page
   * and, when the page's section has a PDF, offers it as a download. Off by default.
   */
  printControl?: ChromeOptionsInput['printControl'];
  /**
   * Print documents and PDFs (ADR-0081). `sections` is the default for a section that
   * authors no `pdf` key in `sections.yaml` (an authored value wins); `site` turns on
   * the whole-site PDF at `/pdf/site.pdf`; `exclude` adds sections and page kinds to
   * leave out of every print document (slide decks are always left out). All off by
   * default. Any PDF turns the print layer on.
   */
  pdf?: PdfOptionsInput;
  /**
   * The page print layer (ADR-0081, #378): print rules that hide the screen chrome and
   * print on white, and a hook that prints a dark-mode page light. Opt-in: on with
   * `print: true`, `printControl: true` or any PDF; off otherwise, so a site that sets
   * none of them builds exactly what it did before. The starter configuration in the
   * consumer setup guide sets `print: true`, so a new site starts with it.
   * `print: false` next to a setting that needs the layer is a config error.
   */
  print?: boolean;
}

/**
 * The six chrome carriers doc-kitty registers with Starlight (ADR-0013, as
 * amended by ADR-0044, which adds `Header`, and ADR-0063, which adds `Sidebar`).
 * A theme targets the carriers' `dk:` slot names, never Starlight's `components`
 * map. `Header` hosts the single `dk:site-header` slot and renders Starlight's
 * stock header when no theme fills it, with no wrapper, so a site without a theme
 * header is unchanged. `Sidebar` composes Starlight's sidebar unchanged and ships
 * the current-entry reveal right after it, so the entry is in view before the
 * sidebar is first painted (FR-004). Paths are
 * package-export specifiers so a consuming site resolves the `.astro` carriers
 * from the `@open-kitty/doc-toolkit` workspace dependency.
 */
const carriers: NonNullable<StarlightUserConfig['components']> = {
  Head: '@open-kitty/doc-toolkit/components/Head.astro',
  PageTitle: '@open-kitty/doc-toolkit/components/PageTitle.astro',
  MarkdownContent: '@open-kitty/doc-toolkit/components/MarkdownContent.astro',
  Footer: '@open-kitty/doc-toolkit/components/Footer.astro',
  Header: '@open-kitty/doc-toolkit/components/Header.astro',
  Sidebar: '@open-kitty/doc-toolkit/components/Sidebar.astro',
};

/**
 * The carriers handed to Starlight for THIS config, read at config time (not at
 * import time). `DK_INTERNAL_STOCK_HEADER=on` drops only `Header`, so the build
 * renders Starlight's stock header. It is a test-only input, used solely by
 * `src/scripts/capture-stock-header.mjs` (research D-01, owner decision
 * 01M59CR08D2F8D3P8T3D0GN9VD); consumers must not set it. Only exactly `on`
 * counts. It is read here, not an internal handoff, so it is deliberately absent
 * from `INTERNAL_ENV_NAMES` (which would clear it).
 */
function carriersForBuild(): NonNullable<StarlightUserConfig['components']> {
  if (process.env.DK_INTERNAL_STOCK_HEADER !== 'on') return carriers;
  // Say so in the build output: a stray setting would otherwise drop a theme's
  // `dk:site-header` without a trace, because `Header` emits no marker.
  console.warn(
    '[dk-config] DK_INTERNAL_STOCK_HEADER=on: the Header carrier is disabled (test-only; used by pnpm fixture:stock-header).',
  );
  return Object.fromEntries(Object.entries(carriers).filter(([name]) => name !== 'Header'));
}

/**
 * The top-level CONTENT folders under the docs root (the candidate sidebar
 * sections). Excludes the reserved, non-content `_meta/` (the registry's home)
 * and any dotfolder (the same `_meta` rule as the shared walk, decision
 * 01M4WE30W61BS7CG5D0KH99T0T). Returns `[]` if the docs root is absent, so sidebar
 * synthesis degrades to nothing rather than throwing.
 */
function topLevelContentDirs(docsRoot: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(docsRoot);
  } catch {
    return [];
  }
  // An excluded top-level folder (ADR-0070) has no pages, so it is not a section on disk.
  const excluded = excludedFoldersFor(docsRoot);
  return entries.filter((name) => {
    if (name.startsWith('.') || name === '_meta' || excluded.includes(name)) return false;
    try {
      return statSync(path.join(docsRoot, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

/**
 * Synthesize the DEFAULT Starlight `sidebar` from the section registry (FR-013,
 * issue #18). Returns `undefined` when there is no `sections.yaml` under the docs
 * root, so a registry-free site keeps Starlight's bare tree-autogeneration
 * (byte-identical to before — NFR-002). With a registry, the sidebar is named,
 * ordered groups (glossary → "Reference"), and any section can be relabelled or
 * reordered by a `sections.yaml` edit alone (the id is bound to the folder name,
 * so moving a section's content is still a file move). Per-page `sidebar`
 * frontmatter (e.g. a deck's
 * `sidebar: { hidden: true }`) is still honored inside each `autogenerate` group.
 *
 * Each group's `autogenerate.directory` is prefixed with `docsDir` (`docs/<id>`)
 * so it matches Starlight's un-stripped `filePath` (`docs/<id>/…`) under the
 * repo-`docs/` layout — without the prefix every group renders EMPTY (no hub link
 * AND no child pages; see `SidebarAutogenGroup`). This restores each section's hub
 * `/<id>/` (presentations, glossary) AND all its child pages, while `treeify`
 * keeps hidden deck nodes out (BA-10 15c deck-absent; FR-013 15d glossary hub).
 */
function registrySidebar(
  docsDir: string,
  gherkinSection?: string,
): StarlightUserConfig['sidebar'] | undefined {
  const docsRoot = path.resolve(process.cwd(), docsDir);
  const registry = resolveSectionRegistry(docsRoot);
  if (!registry) return undefined;
  // `topLevelContentDirs` is a SNAPSHOT of the on-disk dirs taken here, BEFORE the
  // glossary integration codegens `<docsDir>/glossary/**` in its config:setup hook.
  // `registryToSidebar` defaults to seeding the build-generated ids
  // (BUILD_GENERATED_SECTION_IDS) so the glossary's "Reference" group survives even
  // when a consumer `.gitignore`s the generated output (issue #23); a registered
  // section that is neither on disk nor generated warns loudly instead of vanishing.
  // `directoryPrefix` is the docsDir itself: routes' `filePath` is
  // `<docsDir>/<id>/…` (astro-root-relative, un-stripped — Starlight assumes
  // `src/content/docs`), so the autogenerate directory must carry the same prefix.
  //
  // With the opt-in gherkin seam on, its (configurable) section is build-generated
  // too: `doc-kitty:gherkin` writes `<docsDir>/<section>/**` in config:setup, AFTER
  // this snapshot. It is appended to the seed at call time (not to the constant,
  // since the id is per-site), so a first build with no committed output does not
  // warn. With gherkin off the call is exactly the pre-gherkin one (default seed).
  const groups = registryToSidebar(
    registry,
    topLevelContentDirs(docsRoot),
    gherkinSection === undefined
      ? { directoryPrefix: docsDir }
      : {
          directoryPrefix: docsDir,
          generatedIds: [...BUILD_GENERATED_SECTION_IDS, gherkinSection],
        },
  );
  return groups as unknown as StarlightUserConfig['sidebar'];
}

// The route-shaping and draft-publication integrations live in `integrations/`;
// every public symbol is re-exported here so the `./config` entry is unchanged.
export {
  ROUTE_SHAPING_MODULE_ID,
  ROUTE_MIDDLEWARE,
  routeShapingSource,
  routeShapingIntegration,
  sitemapDraftFilter,
  type RouteShapingOptions,
} from './integrations/route-shaping.js';
export { draftPublicationIntegration } from './integrations/draft-publication.js';
export {
  SCENARIO_INDEX_MODULE_ID,
  hasOwnScenarioIndexPage,
  findOwnScenarioIndexPage,
} from './integrations/gherkin.js';
export {
  mermaidFenceTransform,
  resolveDiagramMode,
  DIAGRAM_SENTINELS,
  SENTINEL_THEME_VARIABLES,
  BUILD_MERMAID_CONFIG,
  BUILD_SVGO_CONFIG,
  BUILD_MERMAID_OPTS,
  DEFAULT_PLANTUML_SERVER_URL,
  resolvePlantumlServerUrl,
  sentinelThemeRewrite,
  type DiagramMode,
} from './integrations/diagrams.js';

/**
 * The FR-003 build notice for a non-sandbox PlantUML opt-in, or null for sandbox
 * (nothing is printed when unset). The one place the text lives. The config file's
 * path is not known at definition time, so `<path>` stays a literal placeholder.
 */
function plantumlExternalNotice(
  resolution: ReturnType<typeof resolvePlantumlAllowExternal>,
  diagramsOn: boolean,
): string | null {
  if (resolution.mode === 'sandbox') return null;
  const declared = describeDeclared(resolution, { notice: true });
  const verify = `dockitty-assert-plantuml-no-remote-include --astro-config <path> --server <url> --canary-host <host> --canary-port ${PLANTUML_CANARY_PORT} --service-container <container>`;
  const text =
    resolution.mode === 'internet'
      ? `[dk-plantuml] WARNING: ${declared}: the service may fetch any URL, including internal networks and cloud metadata endpoints. Verify it with: ${verify}`
      : `[dk-plantuml] ${declared}. The build cannot see the service; verify it with: ${verify}`;
  return diagramsOn ? text : `${text} (diagrams are off, so nothing is rendered)`;
}

export function defineDocKittyIntegrations(options: DocKittyOptions) {
  // First, before anything can throw: a config starts from no internal handoffs,
  // so nothing an earlier config in this process wrote leaks into this one.
  clearInternalEnv();
  const {
    title,
    description,
    social,
    sidebar: sidebarOption,
    hub: hubOption,
    docsDir = 'docs',
    base = '/',
    theme,
    diagrams = false,
    plantumlAllowExternal,
    markua = false,
    githubAlerts = false,
    tomAnnex = false,
    indexBasename,
    exclude,
    gherkin,
    openapi,
    packs,
    legacyHtmlRedirects,
    metadataBlocks,
    footer,
    pageFormats,
    repository,
    printControl,
    pdf,
    print,
    starlight: overrides,
  } = options;
  const { starlightSidebar: sidebar, indexLabel, childCap, cappedLabel, chrome: sidebarChrome } =
    splitSidebarOption(sidebarOption);
  const { pageSize } = parseHubOption(hubOption);
  // ADR-0091: a sidebar the consumer wrote says which link is a group's index. Read the one
  // Starlight renders: the `starlight.sidebar` escape hatch wins over the `sidebar` array.
  const writtenSidebar = overrides?.sidebar !== undefined ? { sidebar: overrides.sidebar, where: 'starlight.sidebar' } : { sidebar, where: 'sidebar' };
  const sidebarChromeInput: ChromeSidebarInput = marksGroupIndex(writtenSidebar.sidebar, writtenSidebar.where)
    ? { ...sidebarChrome, titleIsIndex: true }
    : sidebarChrome;

  // The page-chrome options: validated EAGERLY, so a bad value throws before any hook
  // runs, and published for the carriers and routes, which must not import this
  // module. `chromeOptions()` is the one reader, and it owns the defaults.
  const chromeInput = validateChromeOptions({ sidebar: sidebarChromeInput, metadataBlocks, footer, pageFormats, repository, printControl });
  setInternalEnv(DK_CHROME_OPTIONS_ENV, JSON.stringify(chromeInput));

  // Opt-in gherkin seam (ADR-0046/0051): normalised + validated EAGERLY here, so a
  // bad option throws a `[dk-gherkin]` Error at config time, before any hook runs.
  // `undefined` when the option is absent — every gherkin branch below then
  // contributes nothing (byte-identical array, sidebar call and corpus).
  const gherkinOpts = gherkin === undefined ? undefined : resolveGherkinOptions(gherkin);

  // Print documents and PDFs (ADR-0081): validated eagerly, resolved against the
  // section registry (an authored section `pdf` wins over the site default), and
  // published for the print route, the print control, served surfaces and the gates.
  const pdfInput = pdf === undefined ? undefined : validatePdfOptions(pdf);
  // The registry is read again here, quietly: the sidebar's own read already printed
  // any registry warning, including one for an invalid `pdf` value.
  // A section with no page on the site (an excluded folder, or no folder at all) gets no
  // print document (#474). A section the build generates later (the glossary, the
  // gherkin pages) counts as present, as it does for the sidebar (`registrySidebar`).
  const pdfDocsRoot = path.resolve(process.cwd(), docsDir);
  let sectionsWithPages: Set<string> | undefined;
  const hasPages = (id: string): boolean => {
    const excludedNow = normalizeExcludedFolders(exclude);
    if (excludedNow.includes(id)) return false;
    if (BUILD_GENERATED_SECTION_IDS.includes(id) || id === gherkinOpts?.pages?.section) return true;
    sectionsWithPages ??= new Set(
      walkMarkdownPaths(pdfDocsRoot, { exclude: excludedNow })
        .filter((rel) => rel.includes('/'))
        .map((rel) => rel.split('/')[0]),
    );
    return sectionsWithPages.has(id);
  };
  const resolvedPdf = resolvePdfOptions(pdfInput, resolveSectionRegistry(pdfDocsRoot, { warn: () => {} }), undefined, hasPages);
  setInternalEnv(DK_PDF_OPTIONS_ENV, JSON.stringify(resolvedPdf));
  // The evidence-index opt-in (#401), published for the artifact gate.
  if (tomAnnex === true) setInternalEnv(DK_TOM_ANNEX_ENV, 'on');
  // The print layer (ADR-0081): opt-in, resolved eagerly so `print: false` next to the
  // print control or a PDF throws at config time. Off, it is in no module graph.
  const printLayer = resolvePrintLayer({ print, printControl, pdfDocuments: pdfDocumentNames(resolvedPdf) });

  // PlantUML external-include opt-in (#268): resolved EAGERLY so an invalid value
  // throws at config time. The resolution is always published (sandbox included) so
  // site-config-eval can tell "sandbox" from "never defined"; the build never reads
  // it back. The notice prints once per call, so it can appear more than once per
  // session (dev-server reloads, the site-config-eval child): intended, every
  // evaluation that declares an opening says so. Unset prints nothing (FR-007).
  const plantumlExternal = resolvePlantumlAllowExternal({
    env: process.env[PLANTUML_ALLOW_EXTERNAL_ENV],
    siteValue: plantumlAllowExternal,
  });
  setInternalEnv(DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV, JSON.stringify(plantumlExternal));
  const plantumlNotice = plantumlExternalNotice(plantumlExternal, diagrams === true);
  if (plantumlNotice) console.warn(plantumlNotice);

  // Always validated (FR-007): the list is now published to the loader and the
  // CLIs, so a bad entry must fail here whether or not `gherkin` is on.
  validateIndexBasenames(indexBasename, 'indexBasename');
  // Publish the one list every consumer reads (config order = priority, so the
  // first name decides `generatedIndexBasename`). Stale values from an earlier
  // config are already gone: see clearInternalEnv() above and ADR-0057.
  setInternalEnv(DK_INDEX_BASENAME_ENV, JSON.stringify(normalizeIndexBasenames(indexBasename)));
  // Kitty packs (#330): validated EAGERLY, so a bad option or a contract snapshot
  // whose lock fails throws a `[dk-packs]` Error at config time. Nothing else
  // reads it yet: pack pages arrive with #338.
  if (packs !== undefined) resolvePacksOptions(packs, { cwd: process.cwd() });
  // Opt-in OpenAPI reference pages: validated EAGERLY, like gherkin, so a bad option
  // or a route collision fails at config time. `undefined` when absent: every
  // openapi branch below then contributes nothing (byte-identical plugins/sidebar).
  const openapiOpts =
    openapi === undefined ? undefined : normaliseOpenApiOptions(openapi, { siteRoot: process.cwd() });
  // The ONE materialised list every surface reads (WP02): bytes and sha256 computed
  // once here (FR-007), the renderer's input paths and the operations with it. Runs
  // before any plugin is built, so a spec that cannot be read, parsed or dispatched
  // fails the build before the renderer is called.
  const openApiCacheDir = path.join(process.cwd(), 'node_modules/.cache/doc-kitty/openapi');
  const openApiSpecs =
    openapiOpts === undefined
      ? undefined
      : materialiseOpenApiSpecs(openapiOpts, {
          siteRoot: process.cwd(),
          offline: openapiOpts.offline,
          cacheDir: openApiCacheDir,
        });
  if (openapiOpts && openApiSpecs) {
    const collision = openApiCollisionMessage(openapiOpts, openApiSpecs, docsDir, indexBasename, gherkinOpts?.pages?.section);
    if (collision) throw new Error(collision);
    // The llms.txt route lists each version's raw document (FR-008), from the
    // materialised list: it never re-reads a spec. Handed off as a file path, not
    // JSON: a big env string breaks every later child spawn (E2BIG).
    setInternalEnv(DK_OPENAPI_ENV, writePublication(openApiCacheDir, toPublication(openapiOpts, openApiSpecs)));
  } else {
    // With the option absent no openApiPlugin runs to own the registry's
    // unreleased-versions sitemap predicate, so THIS evaluation drops any an
    // earlier one in the same process registered (a dev restart re-runs this
    // config against module-level state that survives it): a site that
    // dropped the option must not keep filtering its sitemap (#285).
    unregisterSitemapPredicate('openapi:unreleased-versions');
  }
  // Everything generated-pages (codegen integration, `behaviour` sidebar section)
  // hangs off `sources`, i.e. `pages`: `gherkin: true` or an object without
  // `sources` adds none of it (ADR-0051).
  const gherkinPages = gherkinOpts?.pages;
  // The report the docs loader folds into the digest of every page that shows
  // results (ADR-0055 decision 10), published like DK_INDEX_BASENAME; absent
  // (cleared above) when no results are configured. DK_GHERKIN_ROUTE is
  // re-published by the fence stage's setup hook when an own route is mounted.
  if (gherkinOpts?.results) setInternalEnv(DK_GHERKIN_RESULTS_ENV, gherkinOpts.results.report);

  // Publish the ONE authoritative docs root (F3/F5). This is the exact value the
  // sitemap draft filter resolves internally (`path.resolve(process.cwd(),
  // docsDir)` in both `siteDraftRoutes` and its registry read), so writing it here
  // guarantees the standalone routes' `docsRoot()` reads the section registry from
  // the identical absolute path — not a separately-derived one. Set unconditionally
  // so the signal always reflects the docsDir THIS integration was configured with
  // (a single-site build calls this once; a later call with a different docsDir
  // should win). Absent this call (standalone route render, route unit tests) the
  // env stays unset and `docsRoot()` keeps #22's content-layer fallback verbatim.
  setInternalEnv(DK_DOCS_ROOT_ENV, path.resolve(process.cwd(), docsDir));

  // Excluded folders (ADR-0070): validated eagerly, checked against the tree, and
  // published next to DK_DOCS_ROOT, which the shared walk keys them on. Absent
  // (cleared above) when the site excludes nothing, so a site without the option
  // builds exactly as before.
  const excludedFolders = normalizeExcludedFolders(exclude);
  if (excludedFolders.length) {
    assertExcludedFoldersExist(path.resolve(process.cwd(), docsDir), excludedFolders, docsDir);
    setInternalEnv(DK_EXCLUDE_ENV, JSON.stringify(excludedFolders));
  }

  // Resolve the default → brand → consumer merge (WP01). `undefined` yields the
  // M1-degenerate path: `generated === false`, `customCss` the Default layer's
  // two static entries (token sheet + component sheet, NFR-004). Any theme
  // yields `generated === true`.
  const resolved = resolveTheme(theme);
  const { assets } = resolved;
  const faviconPath = faviconHref(assets.favicon);

  // Cascade order (seam 2, C-007 tokens-before-overrides):
  //  - No theme  → the Default layer's two static entries verbatim: the token
  //    sheet (`theme.css`) then the component sheet (`dk-components.css`).
  //  - A theme   → the generated token sheet (virtual CSS module emitted by the
  //    manifest integration, substituting `theme.css`) FIRST, then the merged
  //    brand/consumer `customCss` unchanged. The replacement is IDENTITY-based
  //    (whichever entry === `DEFAULT_TOKEN_SHEET` becomes `THEME_CSS_MODULE_ID`),
  //    not positional — `resolveTheme`'s `DEFAULT_LAYER.customCss` shape is an
  //    internal detail of `theme.ts` (see `GLOBAL_COMPONENT_SHEETS`), so this
  //    must not assume the token sheet sits at a fixed index. Every other entry
  //    — the component sheet (`DK_COMPONENTS_CSS_SHEET`) and any brand/consumer
  //    sheet — rides through untouched, so the component sheet survives the
  //    brand replacement and reaches branded docs (#68/C-002); `DeckLayout`
  //    links it explicitly for the out-of-frame deck route, which gets no
  //    global `customCss` injection.
  const customCss = resolved.generated
    ? resolved.customCss.map((sheet) => (sheet === DEFAULT_TOKEN_SHEET ? THEME_CSS_MODULE_ID : sheet))
    : resolved.customCss;

  // FR-009 font forwarding (MECHANISM, not a brand mandate): each `assets.fonts`
  // entry a theme declares is forwarded to Starlight's `<head>` as a
  // `<link rel="stylesheet">`, so a theme that ships a (self-hosted or CDN) font
  // stylesheet URL gets it loaded on every page. The Spec Kitty brand deliberately
  // ships NO font URL — a remote @import/link would make the build non-deterministic
  // for the visual baseline, and its faces render fine on fallback stacks — so this
  // list is EMPTY there and no font <link> is emitted. The mechanism stays for
  // downstream themes that DO choose to ship font URLs (self-contained/deterministic
  // is a brand CHOICE, not a toolkit limitation).
  const fontHead: NonNullable<StarlightUserConfig['head']> = (assets.fonts ?? []).map(
    (href) => ({ tag: 'link', attrs: { rel: 'stylesheet', href } }),
  );

  // FR-013 (issue #18): with NO explicit `sidebar`, synthesize a named, ordered,
  // relocatable sidebar from the section registry (glossary → "Reference"). The
  // caller's explicit `sidebar` still wins; a registry-free site keeps Starlight's
  // bare tree-autogeneration (registrySidebar → undefined). Resolved once here so
  // the value is decided BEFORE the build hooks run.
  // With generated gherkin pages on, their section id is threaded in as
  // build-generated (see `registrySidebar`); off (no `sources`) → the call is the
  // unchanged single-argument form.
  const generatedSidebar = sidebar ?? registrySidebar(docsDir, gherkinPages?.section);
  // The renderer swaps each placeholder group for its version's tree, so the groups
  // are appended to whatever sidebar the site has (an adopter's explicit one too:
  // without them the pages are unreachable). A site with no sidebar and no section
  // registry relied on Starlight's autogenerated tree, which an explicit sidebar
  // replaces, so that tree is stated. Absent the option, the value is untouched.
  const resolvedSidebar =
    openapiOpts && openApiSpecs
      ? ([
          ...(generatedSidebar ?? starlightDefaultSidebar(docsDir)),
          ...openApiSidebarGroups(openapiOpts, openApiSpecs),
        ] as StarlightUserConfig['sidebar'])
      : generatedSidebar;

  // C-004: a sidebar the consumer wrote — through `sidebar` or the `starlight`
  // escape hatch — is authoritative and is never reshaped. Only a sidebar the
  // toolkit (registry groups) or Starlight (bare autogeneration) generated is.
  const sidebarIsGenerated = sidebar === undefined && overrides?.sidebar === undefined;

  // Options for the route-shaping seam, resolved once here, and the ONE build
  // state of this config. `draftPublicationIntegration` writes the withheld
  // drafts into it when its setup hook has resolved DK_PUBLISH_DRAFTS; the
  // route-shaping module source is generated later, on load, and reads it.
  const buildState = createBuildState();
  const routeShaping: RouteShapingOptions = {
    docsDir,
    base,
    indexBasename,
    shapeSidebar: sidebarIsGenerated,
    pagination: overrides?.pagination !== false,
    ...(indexLabel ? { indexLabel } : {}),
    ...(childCap !== undefined ? { childCap } : {}),
    ...(cappedLabel ? { cappedLabel } : {}),
    ...(pageSize !== undefined ? { pageSize } : {}),
  };

  const starlightConfig: StarlightUserConfig = {
    title,
    ...(description ? { description } : {}),
    ...(social ? { social } : {}),
    ...(resolvedSidebar ? { sidebar: resolvedSidebar } : {}),
    // Theme assets ride Starlight-native config (ADR-0015 decision 4/5): no
    // Header/SiteTitle override, no components-map expansion. A consumer's own
    // `starlight` escape hatch still wins (spread after these).
    ...(assets.logo ? { logo: { src: assets.logo } } : {}),
    // `favicon` is NOT a specifier Starlight can resolve — it is a served path.
    // `faviconHref` maps the theme's package asset to the one path
    // `docKittyFavicon` emits below (Starlight applies `base` itself).
    ...(faviconPath ? { favicon: faviconPath } : {}),
    head: [
      ...fontHead,
      // No-flash pre-paint (FR-005/NFR-001, contract C-1/C-5): a Starlight
      // `head[]` entry with `content` renders as a SYNCHRONOUS CLASSIC inline
      // `<script>` (no `type=module`/`defer`/`async`), so it executes during
      // `<head>` parse — BEFORE `<body>` — and sets `data-toc-collapsed` on
      // `<html>` for a returning reader with a collapsed preference, so the
      // outline never flashes expanded then collapses. The SOURCE lives in
      // WP01's `toc-rail/pre-paint` (blocked-storage-safe `try/catch`).
      { tag: 'script', content: PRE_PAINT_SCRIPT },
      // The current-sidebar-entry reveal (FR-022) is not a head entry: the
      // `Sidebar` carrier ships it right after Starlight's sidebar, so it runs
      // before the sidebar is first painted (FR-004, ADR-0063).
    ],
    customCss,
    ...overrides,
    // Starlight's own Markdown options (#144), merged so a consumer override
    // keeps its keys. Applied after `...overrides` for the same reason as
    // `routeMiddleware`.
    markdown: {
      // Starlight 0.34 turned heading links on by default. Operator decision
      // 2026-10-18: parity (off); adopting anchors is a separate later change.
      // A consumer can still opt in through `starlight.markdown.headingLinks`.
      headingLinks: false,
      ...overrides?.markdown,
      // Starlight 0.41+ runs its Markdown transforms (asides, heading links, RTL
      // code, which Markua `T>` tips rely on) only on `src/content/docs` and
      // these directories. The docs root is always one of them.
      // A consumer entry that resolves to the docs root is not listed twice.
      processedDirs: [
        docsDir,
        ...(overrides?.markdown?.processedDirs ?? []).filter(
          (dir) => path.resolve(dir) !== path.resolve(docsDir),
        ),
      ],
    },
    // Route middleware is MERGED, not replaced (C-004): the toolkit's runs first
    // and whatever the consumer lists under `starlight.routeMiddleware` runs
    // after it, on the already shaped route data, so the consumer has the last
    // word. Applied after `...overrides` for the same reason as `components`.
    routeMiddleware: [ROUTE_MIDDLEWARE, ...[overrides?.routeMiddleware ?? []].flat()],
    // The toolkit's UI strings (#161) ride a Starlight plugin. It is listed FIRST:
    // Starlight merges injected translations in plugin order, so an adopter's
    // plugin (kept, after ours) can still override the `en` default.
    // The openapi plugins follow the adopter's: the stylesheet filter must run after
    // every plugin that could add `starlight-openapi/styles`.
    plugins: [
      DOC_KITTY_I18N_PLUGIN,
      ...(overrides?.plugins ?? []),
      ...(openapiOpts && openApiSpecs ? openApiPlugins(openapiOpts, openApiSpecs, base) : []),
    ],
    // Seam 3 (ADR-0013/ADR-0015 decision 3): the components map is FIXED at the
    // six carriers, in EVERY case (with or without a theme; ADR-0044 added
    // `Header` to the original four, ADR-0063 added `Sidebar`). The exactly-six
    // invariant is established HERE by config ordering — `components` is
    // applied AFTER `...overrides`, so a consumer's escape hatch cannot silently
    // add a seventh carrier override (a theme addresses the carriers' `dk:`
    // slots, never this map). `assert-chrome-artifacts.mjs` proves the five
    // marker-emitting carriers are live in the built output (`Header` emits no
    // marker, by design); the ordering below is what makes these the only six.
    // The one exception is the test-only `DK_INTERNAL_STOCK_HEADER=on`, which
    // drops `Header` (see `carriersForBuild`).
    components: carriersForBuild(),
  };

  // Presence-gate (NFR-002): the glossary seam is added ONLY when a definitions
  // file exists under the site root — the byte-identical twin of `diagrams: false`.
  // Read once here (a cheap `existsSync`) so the array shape is decided BEFORE the
  // build hooks run; the authoritative parse happens once inside the hook.
  const glossaryActive = isGlossaryActive(process.cwd());

  // Opt-in Markua seam (FR-011): the byte-identical twin of `diagrams: false`.
  // With `markua` absent/false the whole seam below is omitted, so the array +
  // corpus stay byte-identical (NFR-001). WP10 flips it on for the example.
  const markuaActive = markua === true;
  // The render-time glossary re-derive (OnThisPage.astro) runs in a separate module
  // graph, so it learns the Markua opt-in through this handoff (#113). Absent when off.
  if (markuaActive) setInternalEnv(DK_MARKUA_ENV, 'on');

  return [
    // Markdown processor pin (ADR-0060, #119): ALWAYS FIRST. Astro 7 defaults to
    // Sätteri, which drops every remark/rehype plugin; the `unified()` processor
    // must be set before the first integration below (or Starlight) appends one.
    // It registers no plugin, so every order comment below still holds.
    markdownProcessorIntegration,
    // HTML whitespace parity (#145, B11): `compressHTML: true`, operator
    // decision 2026-10-18. Registers no plugin, so no order pin moves.
    compressHtmlIntegration,
    // Always-on `kind: Schematic` seam (ADR-0067). BEFORE the diagrams seam: its remark
    // plugin adds the ```plantuml fence that the diagram plugins then render. The
    // fence is added only when build-mode diagrams will render it (PlantUML has no
    // client renderer). A page without `kind: Schematic` is untouched.
    schematicIntegration(docsDir, indexBasename, diagrams === true && resolveDiagramMode() === 'build', base),
    // Opt-in diagrams seam (FR-001): PREPENDED before Starlight when
    // `diagrams: true`, so the diagram machinery sits ahead of `starlight()` in
    // the integrations array (ordering contract). Omitted entirely when off —
    // the spread below is then byte-identical to the pre-M5 array (zero cost).
    ...(diagrams ? [diagramsIntegration] : []),
    // SINGLE `remark-directive` owner (ADR-0030 D-07): registered EXACTLY ONCE,
    // gated on (glossary OR markua), and PREPENDED before BOTH the markua and
    // glossary integrations. `updateConfig` APPENDS to `markdown.remarkPlugins`,
    // so prepending this owner makes `remarkDirective` lead the combined order —
    // ahead of Markua's `normalise → attributes → callouts` AND the glossary's
    // `term → autolink` (identical to the pre-hoist glossary order). A double
    // registration or a silent non-registration is the exact ownership bug the
    // squad flagged; the `glossary-active / markua-inactive` counting assertion
    // (markua-attributes.test.ts) locks it. Omitted when both features are off →
    // byte-identical array (FR-011/NFR-001).
    ...(glossaryActive || markuaActive ? [directiveIntegration] : []),
    // Opt-in Markua seam (ADR-0030; FR-005/006/007/011): PREPENDED before
    // Starlight when `markua: true`, mirroring the diagrams shape, so its remark
    // plugins run BEFORE Starlight's `remarkAsides` — WP04's mapped-directive
    // asides must already be present when `remarkAsides` visits (the native-aside
    // consumption ordering; WP10's `T>`→`starlight-aside--tip` assertion fails
    // loudly on a reorder). Omitted entirely when off — byte-identical (NFR-001).
    ...(markuaActive ? [markuaIntegration()] : []),
    // Presence-gated glossary seam (M4, ADR-0025/0026/0027/0028): PREPENDED before
    // Starlight when `.contextive/definitions.yaml` exists, mirroring the diagrams
    // shape. Omitted entirely when absent — the spread contributes NOTHING, so a
    // glossary-free array + corpus is byte-identical to pre-M4 (NFR-002). WP09 lands
    // the example definitions file; until then this is inert on the example.
    ...(glossaryActive ? [glossaryIntegration(docsDir, base, indexBasename)] : []),
    // Opt-in gherkin seam (ADR-0046): PREPENDED before Starlight, immediately AFTER
    // the glossary, ONLY when `gherkin.sources` is set. Every `config:setup` hook runs
    // before the content-layer sync, so its array position relative to the
    // glossary is not a correctness constraint; it sits after it so build logs
    // read glossary → gherkin. It registers NO remark/rehype plugins (generated
    // pages are plain Markdown on the existing stack), so no plugin-order pin
    // moves. Omitted entirely when absent — byte-identical array.
    ...(gherkinPages ? [gherkinIntegration(gherkinPages, docsDir, indexBasename, gherkinOpts?.results, gherkinOpts?.lint)] : []),
    // Opt-in in-page Gherkin stage (ADR-0051): PREPENDED immediately before
    // Starlight, AFTER the glossary and the codegen hook, whenever the option is
    // set and `fences` is not `false`, or `results` is set (ADR-0055: it adds
    // results to generated pages, and with `fences: false` does only that).
    // Here the position IS a correctness constraint, because this integration
    // registers a remark plugin and `updateConfig` APPENDS: after the glossary
    // means step text is not auto-linked (Q1); before Starlight means Expressive
    // Code and the directive restoration run after it. Omitted when absent, or
    // with `fences: false` and no `results`, so such a site's plugin lists are
    // byte-identical.
    ...(gherkinOpts?.fences || gherkinOpts?.results ? [gherkinFenceIntegration(gherkinOpts)] : []),
    // Opt-in GitHub alerts (#250, ADR-0068): immediately before Starlight, so its
    // remark pass runs AFTER the glossary passes (they see the same blockquote the
    // re-derive does) and BEFORE Starlight's `remarkAsides`, which turns the
    // directives it emits into native asides. Omitted when off: byte-identical.
    ...(githubAlerts === true ? [githubAlertsIntegration] : []),
    starlight(starlightConfig),
    // Always-on draft-publication seam (FR-013..FR-018): resolves
    // DK_PUBLISH_DRAFTS for this build and hands the draft slugs to the
    // build state below, so it sits BEFORE that integration.
    draftPublicationIntegration(routeShaping, buildState),
    // Always-on legacy `.html` redirects seam (ADR-0071): refuses Astro
    // `redirects` keys ending in `.html` and, after the build, writes the
    // `legacyHtmlRedirects` map as flat stubs. AFTER the draft-publication
    // seam, whose setup hook records DK_PUBLISH_DRAFTS for this build.
    legacyHtmlRedirectsIntegration(legacyHtmlRedirects, docsDir, indexBasename),
    // Always-on route-shaping seam (FR-011, FR-019..FR-023): serves the data the
    // toolkit's route middleware (registered in `starlightConfig` above) reads,
    // and prints the shaping warnings once when the build is done.
    routeShapingIntegration(routeShaping, buildState),
    // Always-on collapsible-TOC-rail client seam (FR-006, IC-04, D2): appended
    // UNCONDITIONALLY — the TOC rail is baseline chrome, so it is NOT gated on a
    // `DocKittyOptions` toggle. Its `injectScript('page', …)` island early-returns
    // on any TOC-free page, so a non-TOC route stays cost-free.
    tocRailIntegration,
    // Always-on diagram/image lightbox (#185): like the TOC rail, baseline reading
    // behaviour with no toggle; its island returns early on a page with no target.
    lightboxIntegration,
    // Always-on content-graph route (#176, FR-010): injects `/api/content-graph.json`
    // UNCONDITIONALLY, like the TOC rail, so no adopter adds a page file and the
    // agent index's `_links.contentGraph` never dangles. Registers no remark/rehype
    // plugin, so no plugin-order pin moves.
    contentGraphIntegration(docsDir, indexBasename),
    // Opt-in evidence index (#401): with `tomAnnex: true`, injects `/api/tom-annex.json`
    // when a published page carries `tom_classification`. Off by default, so a site
    // that classifies pages publishes nothing new until it opts in. Before
    // served-surface detection, which reads the injected route.
    ...(tomAnnex === true ? [tomAnnexIntegration(docsDir, indexBasename)] : []),
    // Always-on sub-processor catalog seam (ADR-0086): the file is the switch, so
    // there is no option. Without `<docsDir>/_meta/subprocessors.yaml` it calls no
    // hook; with one it fails the build on a bad catalog, or injects
    // `/api/subprocessors.json` and `/subprocessors.xml`. Registered before
    // served-surface detection, which reads the resolved routes.
    subprocessorsIntegration(docsDir, title),
    // Per-page Atom entries (FR-020): on unless `pageFormats.atom` is false. Before
    // served-surface detection, which reads the injected route.
    ...(pageFormats?.atom === false ? [] : [pageAtomIntegration(title)]),
    // Print documents (ADR-0081): `/print/<section>/` and `/print/` for the PDFs this
    // site enabled; nothing at all on a site without PDFs. Before served-surface
    // detection, like the Atom route.
    ...printRouteIntegrations({
      enabled: pdfDocumentNames(resolvedPdf).length > 0,
      base,
      docsRoot: path.resolve(process.cwd(), docsDir),
      siteTitle: title,
      siteDescription: description,
    }),
    // Always-on served-surface detection (FR-002): publishes what this site serves,
    // read from its resolved routes, for the agent index and the page chrome. The
    // openapi flag rides along: the renderer's injected routes are invisible to the
    // route walk, so the option says it. Registers no remark/rehype plugin, so no
    // plugin-order pin moves.
    servedSurfacesIntegration(Boolean(openapiOpts), pdfDocumentNames(resolvedPdf)),
    // Guarded slide-split remark transform (ADR-0012): a global markdown plugin
    // that only acts on `kind: Presentation` pages and no-ops everywhere else.
    deckSplitIntegration,
    // One <h1> per page (#191): drops a leading body H1 that repeats the title and
    // demotes any other body H1, so Starlight's title stays the only <h1>.
    singleH1Integration,
    // Always-on authored-content base-prefix seam (review-cycle-1, FR-004/
    // SC-002): base-prefixes every root-absolute internal `<a href>` a rendered
    // markdown page emits. No-ops when no `base` is configured.
    baseAbsoluteLinksIntegration(base, docsDir, indexBasename),
    // INV-1: draft pages are unpublished, so their URLs are excluded here. The
    // filter is composed with the registry's sitemapPredicates (WP02 seam): with
    // none registered it IS the draft filter, so a site without the seams gets the
    // byte-identical behaviour.
    sitemap({ filter: composeSitemapPredicates(sitemapDraftFilter(docsDir, base, indexBasename)) }),
    // Make the built sitemap reproducible (#87, FR-001/NFR-001): an
    // `astro:build:done` step that rewrites each `dist/sitemap-N.xml` with its
    // `<url>` blocks `<loc>`-sorted (code-unit asc), preserving every byte
    // outside the contiguous `<url>` run. Registered AFTER `sitemap(...)` so the page files already exist when
    // the hook runs; the `sitemap-index.xml` is left untouched.
    sitemapOrderIntegration(),
    // Always-on OKF export (#178, FR-018): an `astro:build:done` step that writes
    // `dist/okf/` from the graph file the content-graph route already built. No
    // option disables it. Registered AFTER the graph route and the sitemap step.
    okfExportIntegration(docsDir, indexBasename, tomAnnex === true),
    // Transport the merged `kind → layout` + `dk:slot → component` maps to the
    // carriers as `virtual:doc-kitty/manifest` (synchronous `resolveLayout`, no
    // dynamic import — C-006). Present in EVERY build: `kind-layouts.ts` imports
    // the manifest even on the no-theme path (Hub registered, else Default).
    docKittyManifest(resolved, buildState, { printLayer }),
    // Make the theme's package-asset favicon actually servable at the path
    // handed to Starlight above (no-op with no theme favicon, or when the theme
    // points at a `public/` path the consumer already ships).
    docKittyFavicon(assets.favicon, {}, base),
    // Always-on sidebar icons (FR-026): its check runs in `astro:config:done`, after
    // every generator, and it is off the page unless an icon is authored. Registers no
    // remark/rehype plugin, so no plugin-order pin moves.
    sidebarIconsIntegration(routeShaping, buildState),
  ];
}
