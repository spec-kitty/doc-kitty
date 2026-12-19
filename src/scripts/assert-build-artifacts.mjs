#!/usr/bin/env node
/**
 * assert-build-artifacts.mjs — post-build gate for the example docsite.
 *
 * Usage:
 *   node src/scripts/assert-build-artifacts.mjs <distDir>
 *   pnpm assert:artifacts example/dist
 *
 * Asserts that a clean `astro build` produced every artifact the corpus
 * promises, and exits NON-ZERO with a precise message on the FIRST failure.
 * This is the "what is gated equals what is published" check (FR-010/FR-011):
 * it runs as a step in the WP04 build-example JOB, after the shared composite
 * build action (it is deliberately NOT part of the composite, so the WP05
 * deploy can reuse the pure build without inheriting this PR-gate assertion).
 *
 * Assertions target the example output shape/count (design "Test taxonomy").
 *
 * Zero runtime dependencies: WP01 vendors no XML parser, so XML
 * well-formedness is checked at the string level by a small, honest,
 * stack-based scanner (below) — not by a filename grep, and not by adding a
 * parser dependency.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
// WP05 out-of-map edit (recorded): the chrome + pagefind assertions live in their
// own WP05-owned module to keep lane ownership clean; the main gate awaits them so
// `pnpm assert:artifacts` runs the full set. See kitty-specs/.../WP05-*.md.
import { assertChromeArtifacts } from './assert-chrome-artifacts.mjs';
import { assertSpecificationArtifacts } from './assert-specification-artifacts.mjs';
import { assertOpenApiArtifacts } from './assert-openapi-artifacts.mjs';
import { assertPrintArtifacts } from './assert-print-artifacts.mjs';
import { resolveSiteIndexBasenames } from './site-index-names.mjs';
import { ConfigEvalError, evalRefusal, evaluateGateConfig, evaluateSiteConfig } from './site-config-eval.mjs';
import { findSiteRoot } from '../lib/draft-publication.mjs';
import { compareCodeUnit, parseActor } from '../lib/vocabulary-core.mjs';
import { checkOkfBundle } from '../lib/okf-export/conformance.mjs';
import { tomAnnexProblems } from '../lib/tom-annex/verify.mjs';
import { loadMeasuresCatalog } from '../lib/measures-loader.mjs';
import { checkPlantumlSources, PLANTUML_COM_URL_RE } from './plantuml-guard.mjs';
import {
  DK_PUBLISH_DRAFTS_ENV,
  draftRoutesOf,
  resolveDraftPublicationForGate,
  takeSiteFlags,
} from '../lib/draft-publication.mjs';

// ---------------------------------------------------------------------------
// Pinned expectations for today's example content (T015).
//
// The agent index at /api/index.json lists every *published, agent-discoverable*
// page. Its top-level shape is { title, version, generatedFrom, count, pages[] }
// and its `count` must equal both `pages.length` and the number below.
//
// EXPECTED_INDEX_ENTRY_COUNT is pinned, not hand-waved. Cross-check (authoring
// time), so a wrong build cannot silently lock in a wrong baseline. Derivation
// from the published-`.md` count minus drafts (`isPublished()` excludes drafts
// from the agent index):
//   - PRE-WP03 baseline: example/docs held 14 Markdown files with TWO drafts —
//     example/docs/adr/template.md AND the persona (draft, at its old
//     personas/ location) — i.e. 14 − 2 = 12 published, discoverable pages.
//   - WP03 (ADR-0020) INTERIM delta: the persona is promoted draft → active
//     (+1 published) and relocates to context/audience/; an Audiences hub
//     README is added (+1 published); one retained draft demonstrator persona is
//     added (0 published — still draft). So 12 + 1 + 1 + 0 = 14.
//   - audience-related mission FINAL delta: the three-block demonstrator
//     (architecture/blocks-demonstrator.md, published, +1) and its stale related
//     target (architecture/superseded-note.md, published, +1) are added — both
//     published, so +2. So 14 + 2 = 16 (the prior-mission published set).
//   - slide-decks WP01 delta: a DRAFT smoke deck
//     (presentations/draft-preview.md, doc_status: draft) is added — 0 published,
//     +0 to both counts (BA-7: it must not move the pins).
//   - slide-decks WP04 delta (THIS recompute, atomic — BA-1): the published
//     showcase deck (presentations/showcase-deck.md, kind:Presentation,
//     doc_status:active, +1 — it stays fully enumerated by Starlight and the
//     generators; the deck route only shadows the URL, "shadow, not exclude")
//     AND the presentations overview Hub (presentations/README.md, kind:Hub,
//     doc_status:active, +1). Both published, so +2. So 16 + 2 = 18.
//   - slide-decks POST-WP04 tree: 21 Markdown files with THREE drafts (adr/template,
//     the retained draft persona context/audience/draft-persona.md, and the WP01
//     draft deck presentations/draft-preview.md) → 21 − 3 = 18 published.
//   - diagrams WP04 delta (THIS recompute): the published diagram demonstrator
//     (architecture/diagram-demonstrator.md, doc_status:active, +1) is added — the
//     SOLE new published route of the M5 diagrams mission. The parallel deck WP05
//     edits an ALREADY-published deck route (adds a diagram to it, adds no URL), so
//     it moves no count. So 18 + 1 = 19.
//   - POST-diagrams-WP04 tree: 22 Markdown files with THREE drafts (unchanged
//     draft set) → 22 − 3 = 19 published, cross-checking the +1 delta above.
// The diagram demonstrator is the ONE count-moving published page of the diagrams
// mission (WP04 owns this +1; WP05 changes no count — BA/F5-sizing single-pin guard).
//
// Sitemap parity (INV-1): the @astrojs/sitemap `filter` DROPS every draft page's
// URL, so the sitemap's page-URL count equals this same published set — 19 — and
// every draft page (adr/template + the draft persona + the draft deck) is absent
// from it. The published showcase deck IS present in the sitemap (it is a normal
// enumerated collection entry; the out-of-frame route only changes what HTML the
// URL renders, not whether the URL is generated).
//
// Bump this ONLY as a deliberate, reviewable act when example content changes.
// WP09 (M4 glossary on-switch) adds SIX published pages — the three glossary-demo
// pages and the three codegen'd glossary pages (the hub + one per context) — taking
// the published set from 19 to 25.
//   - reveal-deck-remediation adds one published diagram-free deck
//     (presentations/roadmap-deck.md, doc_status:active, +1) → 25 → 26. Its sibling
//     showcase-deck edits only add diagrams INSIDE an already-published deck, so they
//     move no count; roadmap-deck.md is the sole count-moving page of this mission.
//   - markua-syntax-support WP10 adds TWO published guides (guides/markua-showcase.md
//     and guides/markua-malformed.md, both doc_status:active, +2) — the verification
//     corpus for the Markua seam → 26 → 28. They are the only count-moving pages of
//     this mission (the on-switch flips a preset; every other WP was dormant).
//   - deck-house-theme adds one published feature-showcase deck
//     (presentations/feature-tour.md, doc_status:active, +1) → 28 → 29.
//   - markua-decks (#47) adds one published Markua showcase deck
//     (presentations/markua-deck.md, doc_status:active, +1) → 29 → 30.
//   - diagram-build-render WP02 (#13) adds one published PlantUML demonstrator
//     (architecture/plantuml-demonstrator.md, doc_status:active, +1) → 30 → 31.
//     It is the SOLE count-moving published page of WP02 (the build-only twin of
//     the Mermaid demonstrator).
//   - ars-rethorica-example (#01M204RR) WP09 adds the showcase corpus: +25
//     published, agent-discoverable pages, 31 → 56. Breakdown (every rhetoric
//     route is doc_status:active; the WP01 footnote fixtures
//     guides/markua-footnotes-{showcase,malformed}.md are doc_status:draft and
//     do NOT count):
//       · rhetoric hub example/docs/rhetoric/index.md (+1)
//       · Book I/II/III landings book-{one,two,three}/index.md (+3)
//       · about-and-license, introduction, preamble (+3)
//       · book-one/chapter-01..15 (+15)
//       · the two active personas context/audience/rhetoric-{practitioner,student}.md
//         (+2; context/audience/draft-persona.md stays draft, +0)
//       · the codegen'd rhetoric glossary page glossary/rhetoric/index.md (+1)
//     Sum: 1+3+3+15+2+1 = 25. Verified empirically — a clean
//     `pnpm --filter example build` yields api/index.json count == 56 and 25
//     routes matching /rhetoric/ (22 docs + 2 rhetoric personas + 1 glossary).
//   - sidebar-frame-header-carrier (owner decision 2026-10-13) promotes FIVE
//     example pages from draft to active, because the live site is built with
//     drafts off and should keep them: plans/index.md, plans/missions/index.md,
//     plans/missions/mission-alpha.md, plans/missions/mission-beta.md and
//     guides/markua-footnotes-showcase.md (+5) → 56 → 61. No page was added.
//     Four drafts remain: adr/template, context/audience/draft-persona,
//     guides/markua-footnotes-malformed and presentations/draft-preview.
//   - gherkin-feature-pages WP08 (ADR-0046) turns on the generated behaviour
//     section: +6 published pages, 61 -> 67: the hubs behaviour/, behaviour/hr/,
//     behaviour/shipping/ (+3) and the feature pages book-consignment,
//     declare-customs, request-leave (+3). The `@wip` track-consignment page is
//     doc_status:draft and does NOT count.
//   - gherkin-in-any-page (ADR-0051) adds the in-page Gherkin demonstrator
//     guides/scenarios-in-pages.md (doc_status:active, +1) -> 68. The fences on
//     it render in place, so they add no page of their own.
//   - #192 replaces changelog/2026-08-21-v0.1.0.md with changelog/releases.md
//     (both published, +0), and #193 adds the install guide guides/install.md
//     (doc_status:active, +1) -> 69.
//   - #250 adds the GitHub alert fixture guides/github-alerts.md
//     (doc_status:active, +1) -> 70.
//   - openapi-second-slice WP03 (FR-001): the example's three OpenAPI spec
//     versions (main, v1, v1-1) each append ONE synthetic record to the agent
//     index after the docs records. The generated reference PAGES themselves
//     are not docs-collection entries and were already counted only in the
//     sitemap pin below; the synthetic index records add +3: 70 -> 73.
//   - #406 (ADR-0080) adds the TOM classification example pair,
//     context/incident-handling.md and architecture/audit-logging.md
//     (doc_status:active, +2) -> 75.
//   - #341 (sidebar child cap) adds the capped-hub demonstrator,
//     guides/capped-hub/ (a hub and five pages, all published, +6): 75 -> 81.
//   - #401 (evidence index) adds the opt-in generated hub
//     context/evidence-index/index.md (doc_status:active, +1) -> 82.
//   - #342 (paged hub listing) adds the paged-hub demonstrator,
//     guides/paged-hub/ (a hub and seven pages, all published, +8), and its three
//     listing pages (page/2..4) each append ONE synthetic `kind: "Listing"`
//     record after the docs records (+3): 82 -> 93.
const EXPECTED_INDEX_ENTRY_COUNT = 93;

// Sitemap page-URL count == the published set (drafts excluded by the filter).
// WP09 adds the same six glossary pages (3 demo + 3 generated), 19 → 25.
// reveal-deck-remediation adds presentations/roadmap-deck.md (published, +1), 25 → 26.
// markua-syntax-support WP10 adds the two published markua guides (+2), 26 → 28.
// deck-house-theme adds presentations/feature-tour.md (published, +1), 28 → 29.
// markua-decks (#47) adds presentations/markua-deck.md (published, +1), 29 → 30.
// diagram-build-render WP02 (#13) adds architecture/plantuml-demonstrator.md
// (published, +1), 30 → 31.
// ars-rethorica-example (#01M204RR) WP09 adds the same +25 showcase pages
// (the @astrojs/sitemap filter drops drafts, so the sitemap page-URL count equals
// the published index set), 31 → 56. See the index-count derivation above.
// sidebar-frame-header-carrier promotes five example pages from draft to active
// (the Plans section and the footnotes showcase, +5), 56 -> 61.
// gherkin-feature-pages WP08 adds +6 behaviour pages (3 hubs + 3 published
// features; the @wip draft is filtered), 61 -> 67.
// gherkin-in-any-page (ADR-0051) adds guides/scenarios-in-pages.md (published,
// +1), 67 -> 68.
// #193 adds guides/install.md (published, +1; #192's changelog swap is +0),
// 68 -> 69.
// #250 adds guides/github-alerts.md (published, +1), 69 -> 70.
// openapi-reference-pages WP04 (FR-008): the two-version fixture adds 7 generated
// reference pages (2 overviews + 3 + 2 operation pages), unreleased version included:
// they are not docs-collection entries, so the agent-index pin above does not move,
// but the sitemap lists them. 70 -> 77.
// openapi-second-slice WP01: the v1-1 spec (openapi/v1-1.yaml, label `v1-1`) adds
// its overview and 3 operation pages (listParcels, createParcel, getParcel), and
// v1 gains deleteParcel: 77 -> 82. WP08 serves the same v1-1 version from the
// tagged-release archive (openapi/v1-*.yaml) under the same label and ext, so it
// adds and removes no page.
// openapi-second-slice WP05 (FR-015): the unreleased `main` version leaves the
// sitemap — its overview and its 3 operation pages (listParcels, createParcel,
// getParcel) are filtered — while its pages stay built, published and served.
// 82 -> 78.
// #406 (ADR-0080) adds context/incident-handling.md and architecture/audit-logging.md
// (published, +2), 78 -> 80.
// #341 (sidebar child cap) adds guides/capped-hub/ (a hub and five published
// pages, +6): 80 -> 86.
// #401 (evidence index) adds the opt-in generated hub context/evidence-index/
// (published, +1): 86 -> 87.
// #342 (paged hub listing) adds guides/paged-hub/ (a hub and seven published
// pages, +8) and its three listing pages /guides/paged-hub/page/2..4/, which the
// sitemap lists like any page (the operator's ruling, ADR-0089) (+3): 87 -> 98.
const EXPECTED_SITEMAP_URL_COUNT = 98;

// A draft page (example/docs/adr/template.md, doc_status: draft). Its route
// MUST NOT appear in the sitemap once the draft filter is in place.
const DRAFT_ROUTE_MARKER = 'adr/template';

// Required top-level keys of the agent index and their JS types.
const EXPECTED_INDEX_SHAPE = {
  title: 'string',
  version: 'string',
  generatedFrom: 'string',
  count: 'number',
  pages: 'array',
};

// Required STRING keys on each entry in `pages[]`. `doc_status` and `kind` land
// with the finalized metadata contract (ADR-0009 / C-010). The enriched agent
// surface (WP05/WP06) also adds `audience` and `related`, but those are ARRAYS of
// objects — they are DELIBERATELY not listed here: this loop hard-asserts every
// listed key is a `string` (below), so an array key would red a correct build.
// They get a bespoke shape assertion outside that loop instead (agent-surface
// contract).
const EXPECTED_PAGE_KEYS = ['slug', 'route', 'section', 'title', 'doc_status', 'kind'];

// The concrete agent-API `version`. WP05/T028 bumped the owned default from '1' to
// '2' because `related` changed shape (raw slugs → resolved objects) and records
// gained `audience` — a published-contract change consumers branch on (DIRECTIVE_018).
// Pinned to the CONCRETE value, not just its type, so a silent re-bump/regress reds.
// WP03/FR-024 then bumped '2' -> '3': `updated` became a UTC timestamp (YYYY-MM-DDTHH:MM:SSZ).
const EXPECTED_AGENT_API_VERSION = '3';

// `/api/bibliography.json` is a catalog projection emitted OUTSIDE page gating
// (ADR-0018 / FR-015): { version, count, records[] } with each record carrying at
// least id/title/url (catalog-and-citation contract).
const BIBLIOGRAPHY_ENDPOINT_RELPATH = path.join('api', 'bibliography.json');
const EXPECTED_BIBLIOGRAPHY_RECORD_KEYS = ['id', 'title', 'url'];

// `/api/scenarios.json` (gherkin-feature-pages WP10, ADR-0046): the scenario
// index lists exactly the published, agent-discoverable GENERATED feature pages —
// cross-checked against the `kind: Specification` pages in `/api/index.json`
// (built by a different route); the `@wip` track-consignment page is a draft.
// One known scenario pins the per-scenario shape end to end, including the
// anchor Astro's `rehypeHeadingIds` assigned (read from `render().headings`).
const SCENARIO_INDEX_RELPATH = path.join('api', 'scenarios.json');
const SCENARIO_DRAFT_FEATURE_ID = 'behaviour/shipping/track-consignment';
const SCENARIO_KNOWN_FEATURE_ID = 'behaviour/shipping/book-consignment';
const SCENARIO_KNOWN = {
  name: 'Book cargo that fits',
  anchor: 'scenario-book-cargo-that-fits',
  rule: 'A booking within capacity is confirmed',
  tags: ['smoke'],
  outline: false,
};
const SCENARIO_INDEX_LLMS_LINE = 'Scenario index: https://open-kitty.github.io/doc-kitty/api/scenarios.json';

// README-as-index proof: a section's README.md served at its directory route.
// The ADR section's README H1 is "Decision Records"; it must appear in the HTML
// rendered at /adr/ (dist/adr/index.html).
const SECTION_INDEX_RELPATH = path.join('adr', 'index.html');
const SECTION_INDEX_MARKER = 'Decision Records';
const SECTION_INDEX_SOURCE = 'example/docs/adr/README.md';
// #44 / FR-013 / SC-003b: the example ADR README dropped its hand table, so the
// `kind: Hub` layout must AUTO-LIST the ADRs on build. The example's ADR-0001
// renders at /adr/0001-use-astro-starlight/. That link is NOT in the source
// Markdown (the prose names the template file, not 0001), so a built link to it can
// ONLY come from the Hub auto-list — non-fakeable by grepping source Markdown.
const SECTION_INDEX_HUB_LINK = 'adr/0001-use-astro-starlight/';

// A known content page (non-index) that must render to HTML.
const KNOWN_PAGE_RELPATH = path.join('guides', 'getting-started', 'index.html');

// --- slide-decks WP04: the published showcase deck ------------------------------
// The published deck's canonical collection slug. `deckSlug(entry)` (WP01's
// src/lib/deck/deck-slug.ts) is `slugFromEntryId(entry.id)`, and the agent index
// emits that SAME `slug` for each page, so the shipped `slug` field IS deckSlug's
// output — the shared oracle, read from the artifact rather than recomputed.
//
// [Recorded deviation — BA-3 oracle import] The contract asks BA-3 to `import`
// deckSlug directly. This gate runs as `node src/scripts/assert-build-artifacts.mjs`
// with NO TypeScript loader, and deck-slug.ts imports `../metadata.js` (a `.js`
// specifier that resolves only to the `.ts` source under a bundler) — so a runtime
// `import` of the helper throws ERR_MODULE_NOT_FOUND and would red every build.
// The faithful substitute keeps ONE oracle: the deck's route/url parity is checked
// against the agent index's own `slug` (== deckSlug's output) plus the canonical
// `/${slug}/` reconstruction, which catches the prefix-doubling trap deckSlug
// guards (a doubled route would be `/presentations/presentations/showcase-deck/`).
const DECK_SLUG = 'presentations/showcase-deck';
const DECK_ROUTE = `/${DECK_SLUG}/`; // canonical reconstruction — must equal the emitted route
// The WP01 draft smoke deck: absent from every generator AND Pagefind (BA-7).
const DRAFT_DECK_SLUG = 'presentations/draft-preview';
// The published overview Hub route (BA-1 second count-moving page; BA-10 present).
const OVERVIEW_ROUTE = '/presentations/';

// --- diagrams WP04: the published diagram demonstrator (BD-1/BD-2/BD-4) ----------
// The demonstrator renders TWO diagrams spanning two guaranteed types, so the a11y
// lane confirms Mermaid emits a labelled figure for more than one type. Its built
// HTML is the browser-free proof surface: the raw `<pre class="mermaid">` source
// (with injected accTitle/accDescr) + the `<figcaption>` caption must be present in
// document order, and there must be NO rendered `<svg>` inside `figure.dk-diagram`
// (an SVG in the STATIC file would prove a build-time render ran — i.e. NOT
// browser-free; client-side rendering is the M5 premise, ADR-0023 / NFR-004).
const DEMO_RELPATH = path.join('architecture', 'diagram-demonstrator', 'index.html');

// --- diagram-component-css WP01: the third diagram page (#59/T006) --------------
// `architecture/overview.md` carries its own ```mermaid fence and, pre-WP01, was
// in NO test lane — the double-`<pre>` defect (#59) could regress there silently.
const ARCH_OVERVIEW_RELPATH = path.join('architecture', 'overview', 'index.html');

// --- diagram-build-render WP02 (#13): the published PlantUML demonstrator --------
// The build-only twin of the Mermaid demonstrator: one ```plantuml fence with a
// leading `'`-metadata block, rendered at build to a themed, accessible inline
// SVG against the SELF-HOSTED server (never plantuml.com). In BUILD mode its
// figure is asserted exactly like a build Mermaid figure (inline <svg> + <title>/
// <desc> + var() fills + no sentinel/chromatic hex + caption order); in CLIENT
// mode PlantUML is build-only, so the fence stays a plain `language-plantuml`
// code block (no figure). The accessible name + caption are the page's own
// `' title:` / `' description:` values (kept in sync with the fixture).
const PLANTUML_DEMO_RELPATH = path.join('architecture', 'plantuml-demonstrator', 'index.html');
const PLANTUML_ACC_NAME = 'Build-time PlantUML render';
const PLANTUML_CAPTION =
  'Markdown is parsed, the loader hands the themed source to a self-hosted PlantUML server, which renders the static SVG the reader is served with no client JavaScript.';
// The two demonstrator diagrams, in DOCUMENT ORDER, each keyed by the tokens the
// no-JS degradation guarantee (FR-008/NFR-003) must preserve in the static HTML:
//   - `keyword` — the diagram-TYPE declaration (proves the raw source survives),
//   - `label`   — a concrete node/actor label from the page (real content, not just
//                 a `<pre>` shell),
//   - `caption` — the exact `<figcaption>` description span (the caption survives),
//   - `accName` — the injected `accTitle` value (BD-1 accessible name in source).
// Diagram 1 is the all-fields FLOWCHART (title present → accName ≠ description).
// Diagram 2 is the description-only SEQUENCE (title ABSENT → accName == description,
// the accTitle→description name fallback, proven on a non-flowchart type).
const DEMO_DIAGRAMS = [
  {
    what: 'all-fields flowchart',
    keyword: 'flowchart',
    label: 'Docs tree',
    caption: 'The docs tree is loaded once, fanned out to the site and the feeds, then Starlight emits the static HTML.',
    accName: 'Build-and-publish pipeline', // from `%% title` (distinct from description)
    nameIsFallback: false,
  },
  {
    what: 'description-only sequence',
    keyword: 'sequenceDiagram',
    label: 'Reader',
    caption: 'A reader requests a page and the static host returns pre-rendered HTML, with no server in the loop.',
    accName: 'A reader requests a page and the static host returns pre-rendered HTML, with no server in the loop.',
    nameIsFallback: true, // no `%% title` → accTitle falls back to the description
  },
];

// --- BD-4: pinned diagram deps + no CDN -----------------------------------------
// The toolkit manifest that DECLARES the diagram deps (exact pins, no `^`/`~`), and
// the pnpm lockfile that RESOLVES them. Resolved relative to THIS script so the gate
// does not depend on the caller's cwd.
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const TOOLKIT_MANIFEST = path.join(REPO_ROOT, 'src', 'package.json');
// The example's docs tree. Its section-index names are read from its
// astro.config.mjs (FR-007: the config is the one source; a list kept here would
// drift from it). Resolved on first use, since reading the config starts a process.
const EXAMPLE_DOCS_DIR = path.join(REPO_ROOT, 'example', 'docs');
let exampleIndexBasenames;
function exampleIndexNames() {
  exampleIndexBasenames ??= resolveSiteIndexBasenames(EXAMPLE_DOCS_DIR, { tool: 'assert-build-artifacts' }).names;
  return exampleIndexBasenames;
}

/** Every `.html` file under `dir`, as absolute paths. */
async function htmlFilesUnder(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFilesUnder(abs)));
    else if (entry.name.endsWith('.html')) out.push(abs);
  }
  return out;
}
/** Every `.json` file under `dir`, as absolute paths. */
async function jsonFilesUnder(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await jsonFilesUnder(abs)));
    else if (entry.name.endsWith('.json')) out.push(abs);
  }
  return out;
}

/** Every `href` in a parsed `_links` object, including the entries of array relations (`related`). */
function linkHrefsOf(links) {
  const hrefs = [];
  for (const value of Object.values(links ?? {})) {
    for (const rel of Array.isArray(value) ? value : [value]) {
      if (rel && typeof rel.href === 'string') hrefs.push(rel.href);
    }
  }
  return hrefs;
}

/** Collect every `_links` object in a parsed agent payload (top level and per record). */
function collectLinkObjects(doc) {
  const found = [];
  if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
    if (doc._links) found.push(doc._links);
    for (const page of Array.isArray(doc.pages) ? doc.pages : []) {
      if (page && page._links) found.push(page._links);
    }
  }
  return found;
}

/**
 * Every `_links` href in `dist/api/**\/*.json` must resolve to a built file. The
 * site origin and base are read off the index's own `self` link; a path ending
 * in `/` resolves to `<path>/index.html`, anything else is a file path as-is.
 * An href outside the site fails too: these links point at the site's own output.
 * Returns the href -> `dist`-relative-file mapper, so callers resolve against the same base.
 */
async function assertAgentLinksResolve(distDir, index) {
  // The gate reads the index at `dist/<INDEX_RELPATH>` (the `--index-path` value, default
  // `api/index.json`); the site base is whatever precedes that path in the index's own
  // `self` link. No derivable base is a failure.
  const indexRel = INDEX_RELPATH.split(path.sep).join('/');
  const selfSuffix = `/${indexRel}`;
  const selfHref = index?._links?.self?.href;
  let selfPath = null;
  try {
    selfPath = typeof selfHref === 'string' ? new URL(selfHref).pathname : null;
  } catch {
    selfPath = null;
  }
  if (selfPath === null || !selfPath.endsWith(selfSuffix)) {
    fail(
      `agent _links: cannot derive the site base — ${indexRel}'s _links.self.href is ${JSON.stringify(selfHref ?? null)}, ` +
        `which must be an absolute URL ending in ${selfSuffix} (the file this gate read). --index-path is relative to ` +
        `dist, so drop any site-base prefix from it; if the index route is mounted elsewhere, pass its path relative ` +
        `to the site base as --index-path and make its indexPath match where the build emits it (#103)`,
    );
  }
  const selfUrl = new URL(selfHref);
  const basePath = selfPath.slice(0, selfPath.length - selfSuffix.length);
  /** The `dist`-relative file an in-site href names, or null when it is outside the site. */
  const builtRelOf = (href) => {
    const url = new URL(href, selfUrl);
    const inSite = url.origin === selfUrl.origin && (url.pathname === basePath || url.pathname.startsWith(`${basePath}/`));
    if (!inSite) return { url, rel: null };
    let rel = decodeURIComponent(url.pathname.slice(basePath.length)).replace(/^\//, '');
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    // A decoded `..` (e.g. `..%2F..%2Fx.json`) must not walk out of `dist`: treat it as outside the site.
    const abs = path.resolve(distDir, rel);
    if (abs !== distDir && !abs.startsWith(distDir + path.sep)) return { url, rel: null };
    return { url, rel };
  };
  // Scan set (follow-the-links): start from the index and every JSON beside it (`dirname(indexPath)`,
  // `api/` by default), then follow every in-site `.json` href of every scanned doc until the set stops
  // growing, so the index's own top-level `_links` targets (bibliography, scenarios) are walked wherever
  // they live, independent of directory layout.
  const scan = new Set([path.join(distDir, INDEX_RELPATH)]);
  const indexDir = path.dirname(INDEX_RELPATH);
  if (indexDir !== '.' && existsSync(path.join(distDir, indexDir))) {
    for (const file of await jsonFilesUnder(path.join(distDir, indexDir))) scan.add(file);
  }
  const queue = [...scan];
  while (queue.length > 0) {
    const file = queue.pop();
    let doc;
    try {
      doc = JSON.parse(await readFile(file, 'utf8'));
    } catch {
      continue; // reported as invalid JSON by the check loop below
    }
    for (const links of collectLinkObjects(doc)) {
      for (const href of linkHrefsOf(links)) {
        const { rel } = builtRelOf(href);
        if (rel === null || !rel.endsWith('.json')) continue;
        const abs = path.join(distDir, rel);
        if (!scan.has(abs) && existsSync(abs)) {
          scan.add(abs);
          queue.push(abs);
        }
      }
    }
  }
  let checked = 0;
  for (const file of [...scan].sort()) {
    let doc;
    try {
      doc = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      fail(`agent _links: ${path.relative(distDir, file).split(path.sep).join('/')} is not valid JSON (${error.message})`);
    }
    const label = path.relative(distDir, file).split(path.sep).join('/');
    for (const links of collectLinkObjects(doc)) {
      for (const href of linkHrefsOf(links)) {
        const { rel } = builtRelOf(href);
        if (rel === null) fail(`agent _links: ${label} links to ${href}, which is outside the site (${selfUrl.origin}${basePath}/)`);
        if (!existsSync(path.join(distDir, rel))) {
          fail(`agent _links: ${label} links to ${href}, but ${rel} was not built`);
        }
        checked += 1;
      }
    }
  }
  // The index's own `self` link always counts, so a regression that drops every per-page link
  // would still leave `checked` above zero: count the per-page hrefs of the index on their own.
  const pageHrefs = (Array.isArray(index.pages) ? index.pages : []).reduce(
    (sum, page) => sum + linkHrefsOf(page?._links).length,
    0,
  );
  if (Array.isArray(index.pages) && index.pages.length > 0 && pageHrefs === 0) {
    fail(`agent _links: the index lists ${index.pages.length} page(s) but none carries a _links href (emission regression)`);
  }
  ok(`agent _links: all ${checked} href(s) in ${scan.size} agent JSON file(s) resolve to a built file (index: ${indexRel})`);
  return builtRelOf;
}

const CONTENT_GRAPH_SCHEMA = 'dockitty.content-graph/1';

/** Load the graph the index's `_links.contentGraph` names; a missing link or file fails closed. */
async function loadContentGraph(distDir, index, builtRelOf) {
  const href = index?._links?.contentGraph?.href;
  if (typeof href !== 'string') {
    fail('content-graph: the index has no _links.contentGraph (the always-on route must be declared)');
  }
  const { rel } = builtRelOf(href);
  if (rel === null || !existsSync(path.join(distDir, rel))) {
    fail(`content-graph: _links.contentGraph ${href} names no built file`);
  }
  let graph;
  try {
    graph = JSON.parse(await readFile(path.join(distDir, rel), 'utf8'));
  } catch (error) {
    fail(`content-graph: ${rel} is not valid JSON (${error.message})`);
  }
  if (graph?.schema !== CONTENT_GRAPH_SCHEMA || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    fail(`content-graph: ${rel} is not a ${CONTENT_GRAPH_SCHEMA} document (schema, nodes[], edges[])`);
  }
  return { graph, rel };
}

/** The graph's own determinism contract: nodes by `id`, edges by `(source, rel, target)`, by code unit. */
function assertGraphOrder({ nodes, edges }) {
  const misordered = (items, compare) => items.findIndex((item, i) => i > 0 && compare(items[i - 1], item) >= 0);
  const nodeAt = misordered(nodes, (a, b) => compareCodeUnit(a.id, b.id));
  if (nodeAt >= 0) fail(`content-graph: nodes are not strictly sorted by id (at ${nodes[nodeAt].id})`);
  const edgeAt = misordered(
    edges,
    (a, b) => compareCodeUnit(a.source, b.source) || compareCodeUnit(a.rel, b.rel) || compareCodeUnit(a.target, b.target),
  );
  if (edgeAt >= 0) fail(`content-graph: edges are not strictly sorted by (source, rel, target) (at ${edges[edgeAt].id})`);
}

/**
 * Broken edges cannot ship (#176, FR-014): every edge end is a node of the graph itself, every page
 * or persona node is a built route, and no node is a draft (drafts are absent, so edges into them
 * never exist to dangle).
 */
async function assertContentGraph(distDir, index, builtRelOf) {
  const { graph, rel } = await loadContentGraph(distDir, index, builtRelOf);
  const ids = new Set(graph.nodes.map((node) => node.id));
  for (const edge of graph.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) fail(`content-graph: dangling edge ${edge.id}`);
  }
  assertGraphOrder(graph);
  const drafts = draftRoutesOf(EXAMPLE_DOCS_DIR, exampleIndexNames());
  for (const node of graph.nodes) {
    if (node.kind !== 'page' && node.kind !== 'persona') continue;
    if (drafts.has(node.href)) fail(`content-graph: draft page ${node.id} is a node (drafts must be absent)`);
    if (!existsSync(path.join(distDir, node.href, 'index.html'))) {
      fail(`content-graph: node ${node.id} names ${node.href}, which was not built`);
    }
  }
  ok(`content-graph: ${rel} — ${graph.nodes.length} node(s), ${graph.edges.length} edge(s), sorted, every edge end a node, every page a built route`);
}

/** The bundle the build wrote (#178, FR-018) must exist and satisfy OKF section 11. */
function assertOkfBundle(distDir) {
  const bundle = path.join(distDir, 'okf');
  if (!existsSync(path.join(bundle, 'index.md'))) fail('okf-export: dist/okf/index.md was not written');
  const violations = checkOkfBundle(bundle);
  if (violations.length > 0) {
    fail(`okf-export: ${violations.length} conformance violation(s): ${violations.map((v) => `${v.path}: rule ${v.rule}`).join('; ')}`);
  }
  ok('okf-export: dist/okf/ is an OKF v0.2 bundle with no conformance violation');
}

/**
 * TOM classification end to end (ADR-0080, #406): the example's organisation page and the
 * system page that links to it reach the real content graph, the per-page agent record and
 * the OKF bundle. Reads the built artifacts; nothing here is a synthetic fixture.
 */
async function assertTomClassification(distDir, index, builtRelOf) {
  const { graph } = await loadContentGraph(distDir, index, builtRelOf);
  const SYSTEM_PAGE = 'architecture/audit-logging';
  const ORG_PAGE = 'context/incident-handling';
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const edge = (source, rel, target) => graph.edges.find((e) => e.id === `${source}|${rel}|${target}`);

  const logging = nodes.get('catalog:measure:events-logging');
  if (logging?.kind !== 'catalog' || !/^https:\/\/w3id\.org\/dpv#/.test(logging.url ?? '') || logging.measure?.nature !== 'technical') {
    fail(`tom-classification: content graph lacks a catalog:measure:events-logging node with a DPV url and nature technical (got ${JSON.stringify(logging)})`);
  }
  const systemEdge = edge(SYSTEM_PAGE, 'classified-as', 'catalog:measure:events-logging');
  if (systemEdge?.scope !== 'system') {
    fail(`tom-classification: no system-scope classified-as edge ${SYSTEM_PAGE} -> events-logging (got ${JSON.stringify(systemEdge)})`);
  }
  const orgEdge = edge(ORG_PAGE, 'classified-as', 'catalog:measure:accountability');
  if (orgEdge?.scope !== 'organisation' || !orgEdge.note) {
    fail(`tom-classification: no organisation-scope classified-as edge with a note ${ORG_PAGE} -> accountability (got ${JSON.stringify(orgEdge)})`);
  }
  // Linked, not copied (ADR-0080 decision 5): the system page relates to the organisation page
  // and does not repeat its organisation measures.
  if (!edge(SYSTEM_PAGE, 'related', ORG_PAGE)) fail(`tom-classification: ${SYSTEM_PAGE} has no related edge to ${ORG_PAGE}`);
  const orgTargets = graph.edges.filter((e) => e.source === ORG_PAGE && e.rel === 'classified-as').map((e) => e.target);
  if (orgTargets.length < 2) {
    fail(`tom-classification: ${ORG_PAGE} should classify two organisation measures (got ${JSON.stringify(orgTargets)})`);
  }
  for (const target of orgTargets) {
    if (edge(SYSTEM_PAGE, 'classified-as', target)) {
      fail(`tom-classification: ${SYSTEM_PAGE} restates the organisation measure ${target}`);
    }
  }

  const record = JSON.parse(await readFile(path.join(distDir, 'api', 'pages', `${SYSTEM_PAGE}.json`), 'utf8'));
  const measures = record.tom_classification;
  if (!Array.isArray(measures) || measures[0]?.measure !== 'events-logging' || measures[0]?.label !== 'Events logging') {
    fail(`tom-classification: /api/pages/${SYSTEM_PAGE}.json does not list events-logging first (got ${JSON.stringify(measures)})`);
  }
  const plain = JSON.parse(await readFile(path.join(distDir, 'api', 'pages', 'architecture', 'overview.json'), 'utf8'));
  if ('tom_classification' in plain) fail('tom-classification: an unclassified page record carries tom_classification');

  const concept = await readFile(path.join(distDir, 'okf', `${SYSTEM_PAGE}.md`), 'utf8');
  if (!concept.includes('\n## Measures\n') || !concept.includes('[Events logging](https://w3id.org/dpv#ActivityMonitoring)')) {
    fail(`tom-classification: okf/${SYSTEM_PAGE}.md has no Measures section listing Events logging`);
  }
  ok('tom-classification: classified-as edges (system and organisation scope), the page record and the OKF Measures section come from the real build');
}

/**
 * The evidence index (#401): built and linked exactly when the site opted in and the
 * content graph has classified-as edges, in format 1.x with its label, citing only built pages,
 * and agreeing triple for triple with those edges (see `tom-annex/verify.mjs`).
 */
async function assertTomAnnex(distDir, index, builtRelOf, optedIn) {
  const { graph } = await loadContentGraph(distDir, index, builtRelOf);
  if (optedIn === undefined) {
    // No site config was found, so the opt-in is unknown: a site with classified pages cannot be vouched for.
    if (graph.edges.some((e) => e.rel === 'classified-as')) {
      fail('evidence index: the content graph has classified-as edges, but no astro config was found to say whether the site opted in (`tomAnnex: true`); pass --site-root or --astro-config');
    }
    optedIn = false;
  }
  const annexPath = path.join(distDir, 'api', 'tom-annex.json');
  const annexText = existsSync(annexPath) ? await readFile(annexPath, 'utf8') : undefined;
  const pageBuilt = (url) => {
    const { rel } = builtRelOf(url);
    return rel !== null && existsSync(path.join(distDir, rel));
  };
  // The site prefix exactly as assertAgentLinksResolve derives it: the index's `self` link minus the
  // configured index path, so an index mounted away from api/index.json (#103) still resolves pages.
  const selfUrl = new URL(index._links.self.href);
  const indexRel = INDEX_RELPATH.split(path.sep).join('/');
  const basePath = selfUrl.pathname.slice(0, selfUrl.pathname.length - `/${indexRel}`.length);
  const sitePrefix = `${selfUrl.origin}${basePath}/`;
  // SC-001: every measure of the example's effective catalog is covered or uncovered, exactly once.
  const catalogIds = loadMeasuresCatalog(EXAMPLE_DOCS_DIR).records.map((r) => r.id);
  const problems = tomAnnexProblems({ graph, indexLinks: index?._links ?? {}, annexText, pageBuilt, sitePrefix, catalogIds, optedIn });
  if (problems.length > 0) fail(problems.join('; '));
  ok(
    annexText === undefined
      ? 'evidence index: nothing built or linked, as expected (no `tomAnnex` opt-in, or no classified pages: FR-012)'
      : 'evidence index: api/tom-annex.json is linked, format 1.x with its label, and agrees with every classified-as edge',
  );
}

/** Every text file (`.html`, `.txt`, `.json`, `.xml`) under `dir`, as absolute paths. */
async function textFilesUnder(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await textFilesUnder(abs)));
    else if (/\.(html|txt|json|xml)$/.test(entry.name)) out.push(abs);
  }
  return out;
}
const TOOLKIT_LIB_DIR = path.join(REPO_ROOT, 'src', 'lib');
const PNPM_LOCKFILE = path.join(REPO_ROOT, 'pnpm-lock.yaml');
// #13 (C-002): the build-render deps are exact-pinned (golden-file deps):
// `@beoe/rehype-mermaid` (Mermaid), AND the client-fallback `mermaid` stays
// pinned at 11.17.1. Both are declared regardless of the active render mode, so
// the manifest/lockfile pin checks below run in BOTH modes. PlantUML has no
// render dependency: the toolkit's own `plantumlRender` calls the server (ADR-0090).
const PINNED_DIAGRAM_DEPS = {
  mermaid: '11.17.1',
  '@beoe/rehype-mermaid': '0.4.2',
};
// A CDN import of mermaid in a shipped asset would defeat the self-contained,
// no-external-runtime-request guarantee (NFR-004). In CLIENT mode Mermaid must be
// BUNDLED — an `_astro/mermaid*.js` chunk — and no shipped JS may pull it from a
// CDN host. In BUILD mode NO Mermaid runtime chunk ships at all (NFR-001).
const CDN_MERMAID_RE = /https?:\/\/[a-z0-9.-]*(?:jsdelivr|unpkg|cdnjs|skypack|esm\.sh|jspm|googleapis)[^"'` )]*mermaid[^"'` )]*/i;

// The six build-render sentinel hexes (mirror of config.ts `DIAGRAM_SENTINELS`).
// A raw sentinel surviving into the shipped SVG means the sentinel→var theme
// rewrite missed a themeable colour — every one must become `var(--dk-diagram-*)`.
const BUILD_SENTINEL_HEXES = [
  '#e1f0c1',
  '#c14f8a',
  '#1a2b3c',
  '#7a3ff0',
  '#0f9d58',
  '#f4b400',
];
// A themeable colour in a build SVG references one of the six tokens as a CSS var.
const DK_DIAGRAM_VAR_RE =
  /var\(--dk-diagram-(?:node-fill|node-border|node-text|edge|subgraph-title|cluster-fill)\)/i;

// ---------------------------------------------------------------------------

/** The agent index file, relative to dist; `--index-path` replaces the default in `main`. */
let INDEX_RELPATH = path.join('api', 'index.json');

/**
 * Take `--index-path <dist-relative path>` out of the arguments (FR-006). The value is relative to
 * `dist`, which never nests the site base; one leading `/` is stripped. A `..` segment, an absolute
 * or drive path, or an empty value is refused with exit 2. Other arguments pass through untouched.
 *
 * @param {readonly string[]} args
 * @returns {{ indexPath: string | undefined, rest: string[] }}
 */
function takeIndexPathFlag(args) {
  const flag = '--index-path';
  const at = args.indexOf(flag);
  if (at === -1) return { indexPath: undefined, rest: [...args] };
  const rest = [...args.slice(0, at), ...args.slice(at + 2)];
  const raw = args[at + 1];
  const refuse = (why) => {
    process.stderr.write(`assert:artifacts: ${flag} ${JSON.stringify(raw ?? null)} refused — ${why}\n`);
    process.exit(2);
  };
  if (raw === undefined || raw.startsWith('--')) refuse('the flag needs a value: --index-path <path relative to dist>');
  const value = raw.replace(/^\//, '');
  if (value === '') refuse('the path is empty');
  if (value.startsWith('/') || value.startsWith('\\') || /^[A-Za-z]:/.test(value)) refuse('the path must be relative to dist, not absolute');
  if (value.split(/[\\/]/).includes('..')) refuse('the path must not contain a `..` segment');
  return { indexPath: path.join(...value.split('/')), rest };
}

/**
 * Take `--astro-config <file>` out of the arguments, like the other gates. A missing value exits 2;
 * other arguments pass through untouched.
 *
 * @param {readonly string[]} args
 * @returns {{ astroConfig: string | undefined, rest: string[] }}
 */
function takeAstroConfigFlag(args) {
  const flag = '--astro-config';
  const at = args.indexOf(flag);
  if (at === -1) return { astroConfig: undefined, rest: [...args] };
  const value = args[at + 1];
  if (value === undefined || value.startsWith('--')) {
    process.stderr.write(`assert:artifacts: ${flag} needs a value: ${flag} <file>\n`);
    process.exit(2);
  }
  return { astroConfig: value, rest: [...args.slice(0, at), ...args.slice(at + 2)] };
}

/** Emit a precise failure and exit non-zero (first failure wins). */
function fail(message) {
  process.stderr.write(`assert:artifacts: FAIL — ${message}\n`);
  process.exit(1);
}

function ok(message) {
  process.stdout.write(`assert:artifacts: ok — ${message}\n`);
}

async function readTextOrFail(absPath, label) {
  try {
    return await readFile(absPath, 'utf8');
  } catch (err) {
    fail(`${label}: could not read ${absPath} (${err.code ?? err.message})`);
  }
}

async function assertNonEmptyFile(absPath, label) {
  let info;
  try {
    info = await stat(absPath);
  } catch {
    fail(`${label}: missing (${absPath})`);
  }
  if (!info.isFile()) fail(`${label}: not a file (${absPath})`);
  if (info.size === 0) fail(`${label}: present but empty (${absPath})`);
  return info;
}

/**
 * String-level XML well-formedness check — no parser dependency.
 *
 * A stack-based scanner that honours the XML declaration, comments, CDATA and
 * processing instructions, respects quoted attribute values (so a `>` inside a
 * value does not end a tag), and verifies that every element is closed in the
 * right order. It is not a validating parser, but it genuinely proves the
 * document is balanced and nested — far more than a filename check.
 * Throws Error(reason) on the first structural problem.
 */
function assertWellFormedXml(text) {
  const src = text;
  const len = src.length;
  const stack = [];
  let sawElement = false;
  let i = 0;

  while (i < len) {
    const lt = src.indexOf('<', i);
    if (lt === -1) break; // trailing text only
    i = lt;

    // XML declaration / processing instruction: <? ... ?>
    if (src.startsWith('<?', i)) {
      const end = src.indexOf('?>', i + 2);
      if (end === -1) throw new Error('unterminated processing instruction / XML declaration');
      i = end + 2;
      continue;
    }

    // Comment: <!-- ... -->
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4);
      if (end === -1) throw new Error('unterminated comment');
      i = end + 3;
      continue;
    }

    // CDATA: <![CDATA[ ... ]]>
    if (src.startsWith('<![CDATA[', i)) {
      const end = src.indexOf(']]>', i + 9);
      if (end === -1) throw new Error('unterminated CDATA section');
      i = end + 3;
      continue;
    }

    // DOCTYPE or other declaration: <! ... >
    if (src.startsWith('<!', i)) {
      const end = src.indexOf('>', i + 2);
      if (end === -1) throw new Error('unterminated declaration');
      i = end + 1;
      continue;
    }

    // A real element start/end tag. Find its terminating '>' honouring quotes.
    let j = i + 1;
    let quote = null;
    while (j < len) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j += 1;
    }
    if (j >= len) throw new Error('unterminated tag');

    const inner = src.slice(i + 1, j).trim();
    if (inner.length === 0) throw new Error('empty tag <>');

    if (inner.startsWith('/')) {
      // Closing tag </name>
      const name = inner.slice(1).trim().split(/[\s>]/)[0];
      if (!name) throw new Error('closing tag has no name');
      const open = stack.pop();
      if (open === undefined) throw new Error(`unexpected closing tag </${name}>`);
      if (open !== name) throw new Error(`mismatched tag: expected </${open}>, got </${name}>`);
    } else {
      // Opening or self-closing tag.
      const selfClosing = inner.endsWith('/');
      const body = selfClosing ? inner.slice(0, -1).trim() : inner;
      const name = body.split(/[\s/]/)[0];
      if (!name) throw new Error('opening tag has no name');
      sawElement = true;
      if (!selfClosing) stack.push(name);
    }

    i = j + 1;
  }

  if (!sawElement) throw new Error('no XML element found');
  if (stack.length > 0) throw new Error(`unclosed element(s): ${stack.reverse().join(', ')}`);
}

// --- Deck slide-structure scanners (BA-2 flatten proof) --------------------
// The emitted deck is flat HTML; these depth-aware scanners prove the transform's
// slides are TOP-LEVEL `.slides > section` (not nested inside one wrapper) without
// a DOM parser (NFR-006, zero deps).

/** The inner HTML of the `.slides` container (balanced `<div>` scan), or null. */
function extractSlidesInner(html) {
  const open = html.match(/<div\b[^>]*\bclass="[^"]*\bslides\b[^"]*"[^>]*>/);
  if (!open) return null;
  const start = open.index + open[0].length;
  const tagRe = /<\/?div\b[^>]*>/g;
  tagRe.lastIndex = start;
  let depth = 1;
  let t;
  while ((t = tagRe.exec(html)) !== null) {
    depth += t[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start, t.index);
  }
  return html.slice(start);
}

/** Count DIRECT-child `<section>`s of the given inner HTML (section-depth 0). */
function countDirectChildSections(inner) {
  const re = /<\/?section\b[^>]*>/g;
  let depth = 0;
  let count = 0;
  let m;
  while ((m = re.exec(inner)) !== null) {
    if (m[0].startsWith('</')) depth -= 1;
    else {
      if (depth === 0) count += 1;
      depth += 1;
    }
  }
  return count;
}

/** True iff some top-level `<section>` contains a nested `<section>` (a stack). */
function hasNestedSectionStack(inner) {
  const re = /<\/?section\b[^>]*>/g;
  let depth = 0;
  let nested = false;
  let m;
  while ((m = re.exec(inner)) !== null) {
    if (m[0].startsWith('</')) depth -= 1;
    else {
      if (depth >= 1) nested = true;
      depth += 1;
    }
  }
  return nested;
}

// --- Diagram figure scanner (BD-1/BD-2 / browser-free proof) ----------------
/** Every `<figure class="dk-diagram">…</figure>` block in the HTML, in document
 * order. Non-greedy to `</figure>`; the demonstrator figures hold no nested
 * `<figure>`, so a flat match is exact for this corpus. */
function extractDkDiagramFigures(html) {
  const re = /<figure\b[^>]*\bclass="[^"]*\bdk-diagram\b[^"]*"[^>]*>[\s\S]*?<\/figure>/g;
  return html.match(re) ?? [];
}

/**
 * Detect the diagram render MODE (#13, C-005) from the published demonstrator —
 * the un-fakeable marker is the figure's own shape: an inline `<svg>` ⇒ BUILD
 * render ran; a `<pre class="mermaid">` ⇒ the CLIENT fallback. A homogeneous
 * corpus is required: a figure set that MIXES the two means the mode seam leaked
 * mid-build, which fails loudly here rather than silently half-satisfying either
 * mode's gate. Read once and threaded into every diagram gate so all branches
 * assert the SAME resolved mode.
 */
async function detectDiagramMode(distDir) {
  const demoAbs = path.join(distDir, DEMO_RELPATH);
  await assertNonEmptyFile(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);
  const html = await readTextOrFail(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);
  const figures = extractDkDiagramFigures(html);
  if (figures.length === 0) {
    fail(`diagram demonstrator: no <figure class="dk-diagram"> block — cannot determine the render mode`);
  }
  const anySvg = figures.some((f) => /<svg[\s>]/i.test(f));
  const anyPre = figures.some((f) => /<pre class="mermaid"/i.test(f));
  if (anySvg && anyPre) {
    fail(
      `diagram demonstrator: figures mix inline <svg> and <pre class="mermaid"> — the render mode is not ` +
        `homogeneous (the build-vs-client seam leaked mid-build) — C-005`,
    );
  }
  return anySvg ? 'build' : 'client';
}

/**
 * Assert the diagram demonstrator's STATIC HTML is correct for the ACTIVE MODE
 * (#13, C-005 — mode-aware, never weakened). For both demonstrator diagrams:
 *   - **client** — `<figure class="dk-diagram">` + `<pre class="mermaid">` with
 *     the injected `accTitle`/`accDescr` in the source, the diagram-TYPE keyword
 *     + a concrete label + the `<figcaption>` in document order, and NO `<svg>`
 *     (the client render is browser-free at build; the pre-#13 assertion).
 *   - **build** — `<figure class="dk-diagram">` holding an inline `<svg>` (no
 *     `<pre class="mermaid">`) with a `<title>` (the accessible name) + `<desc>`,
 *     every themeable colour a `var(--dk-diagram-*)` and NO raw sentinel hex, and
 *     the `<figcaption>` after the `<svg>` in document order.
 * Diagram 2 additionally proves the accessible-name FALLBACK on a non-flowchart
 * type (the name == the description when `%% title` is absent).
 */
async function assertDiagramDemonstrator(distDir, mode) {
  const demoAbs = path.join(distDir, DEMO_RELPATH);
  await assertNonEmptyFile(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);
  const html = await readTextOrFail(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);

  const figures = extractDkDiagramFigures(html);
  if (figures.length !== DEMO_DIAGRAMS.length) {
    fail(
      `diagram demonstrator: found ${figures.length} <figure class="dk-diagram"> block(s), ` +
        `expected ${DEMO_DIAGRAMS.length} (an all-fields flowchart + a description-only sequence) — BD-1`,
    );
  }

  DEMO_DIAGRAMS.forEach((spec, i) => {
    const fig = figures[i];
    const tag = `diagram demonstrator: diagram ${i + 1} (${spec.what})`;

    if (mode === 'build') {
      assertBuildDiagramFigure(fig, spec, tag);
      return;
    }

    // BD-1 — figure carries the mermaid <pre> with injected acc-statements.
    // Attribute-tolerant match (not an exact-string search): post-WP01, this is
    // now the ONLY `<pre>` in the figure (the #59 fix), so Starlight's generic
    // `rehypeRtlCodeSupport` pass (which SKIPS descending into an already-
    // matched `<pre>`'s children) correctly reaches it and adds `dir="ltr"` —
    // previously that attribute landed on the stray OUTER `<pre>` instead,
    // never on this inner one, which is why an exact-string match happened to
    // work before. The precise attribute set is not this gate's concern (T006
    // covers the double-wrap and CSS-delivery invariants); only tag identity is.
    const preOpenMatch = /<pre class="mermaid"[^>]*>/.exec(fig);
    const preOpen = preOpenMatch ? preOpenMatch.index : -1;
    const preClose = fig.indexOf('</pre>');
    if (preOpen === -1 || preClose === -1 || !(preOpen < preClose)) {
      fail(`${tag}: no <pre class="mermaid"> source block inside the figure — BD-1`);
    }
    const source = fig.slice(preOpen, preClose); // the raw diagram source only
    if (!source.includes('accTitle:')) {
      fail(`${tag}: the mermaid source has no injected \`accTitle:\` statement (accessible name) — BD-1`);
    }
    if (!source.includes('accDescr:')) {
      fail(`${tag}: the mermaid source has no injected \`accDescr:\` statement (accessible description) — BD-1`);
    }
    if (!source.includes(`accTitle: ${spec.accName}`)) {
      fail(
        `${tag}: injected accTitle is not "accTitle: ${spec.accName}" — the accessible name derived from ` +
          `the ${spec.nameIsFallback ? 'description (title-absent FALLBACK)' : '%% title'} is wrong — BD-1`,
      );
    }
    // Name-fallback proof (title-absent diagram): the accessible name IS the
    // description, not a distinct title.
    if (spec.nameIsFallback && !source.includes(`accDescr: ${spec.accName}`)) {
      fail(
        `${tag}: with no \`%% title\`, accTitle must fall back to the description — accTitle and accDescr ` +
          `should both be the description text, proving the name fallback on a non-flowchart type — BD-1`,
      );
    }

    // BD-2 — real source content: the diagram-TYPE keyword AND a concrete label
    // are present INSIDE the <pre> (not just an empty shell).
    const kwIdx = source.indexOf(spec.keyword);
    const labelIdx = source.indexOf(spec.label);
    if (kwIdx === -1) {
      fail(`${tag}: the diagram-type keyword "${spec.keyword}" is absent from the static source — the raw source did not survive (BD-2 no-JS)`);
    }
    if (labelIdx === -1) {
      fail(`${tag}: the concrete label "${spec.label}" is absent from the static source — the built <pre> is an empty shell, not the real diagram (BD-2 no-JS)`);
    }
    if (!(kwIdx < labelIdx)) {
      fail(`${tag}: "${spec.keyword}" does not precede "${spec.label}" in the source — malformed diagram source (BD-2)`);
    }

    // BD-2 — the caption (figcaption description span) is present AND after the
    // source, in document order (source first, caption below it).
    const captionSpan = `<span class="dk-diagram__desc">${spec.caption}</span>`;
    const captionIdx = fig.indexOf(captionSpan);
    if (captionIdx === -1) {
      fail(`${tag}: the <figcaption> description span "${spec.caption}" is absent — the caption did not survive to the static HTML (BD-2/FR-008)`);
    }
    if (!(preClose < captionIdx)) {
      fail(`${tag}: the caption appears before the diagram source — source + caption are not in document order (BD-2)`);
    }

    // Browser-free proof (NFR-004): no rendered <svg> inside the static figure.
    if (/<svg[\s>]/i.test(fig)) {
      fail(
        `${tag}: the STATIC figure contains a rendered <svg> — a build-time render ran, so the build is NOT ` +
          `browser-free. M5 diagrams render CLIENT-SIDE only (ADR-0023 / NFR-004); the static file must carry ` +
          `the raw source, never an SVG`,
      );
    }
  });

  if (mode === 'build') {
    ok(
      `diagram demonstrator [BUILD]: ${figures.length} dk-diagram figure(s) — inline <svg> + <title>/<desc> ` +
        `accessible name; every themeable colour a var(--dk-diagram-*), NO raw sentinel; caption in document ` +
        `order; NO <pre class="mermaid"> (#13 FR-001/002/003, C-005)`,
    );
    return;
  }
  ok(
    `diagram demonstrator [CLIENT]: ${figures.length} dk-diagram figure(s) — figure + <pre class="mermaid"> + ` +
      `injected accTitle/accDescr; keyword+label+caption in document order; NO static <svg> (browser-free) ` +
      `(BD-1/BD-2/NFR-002/NFR-004)`,
  );
}

/**
 * Build-mode per-figure assertions (#13, FR-001/002/003, NFR-001/004). The
 * static figure holds an inline `<svg>` (the build render ran) that is:
 *   - ACCESSIBLE — a `<title>` naming it (the `%% title`, or the description when
 *     title is absent — the fallback, proven on the sequence diagram) + a `<desc>`;
 *   - THEMED — at least one `var(--dk-diagram-*)` themeable colour AND no raw
 *     sentinel hex left un-rewritten (the sentinel→var rewrite covered every
 *     themeable colour, so `[data-theme]` re-themes it with no JS);
 *   - the SHARED figure/caption — the `<figcaption>` present, after the `<svg>`;
 *   - static — NO `<pre class="mermaid">` and NO client render owner needed.
 */
function assertBuildDiagramFigure(fig, spec, tag) {
  // Inline SVG present; the client `<pre class="mermaid">` is gone.
  const svgOpen = /<svg[\s>]/i.exec(fig);
  if (!svgOpen) {
    fail(`${tag}: the build figure holds no inline <svg> — the build render did not run (#13 FR-001)`);
  }
  if (/<pre class="mermaid"/i.test(fig)) {
    fail(`${tag}: the build figure still carries a <pre class="mermaid"> — a build-mode figure is a pure <svg> (#13)`);
  }

  // Accessible NAME: a `<title>` whose text is the expected accessible name.
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(fig);
  if (!titleMatch) {
    fail(`${tag}: the build <svg> has no <title> — the accessible name (accTitle) was lost (#13 FR-003/NFR-004)`);
  }
  if (titleMatch[1].trim() !== spec.accName) {
    fail(
      `${tag}: the <svg> <title> is "${titleMatch[1].trim()}", expected "${spec.accName}" — the accessible name ` +
        `derived from the ${spec.nameIsFallback ? 'description (title-absent FALLBACK)' : '%% title'} is wrong ` +
        `(#13 FR-003)`,
    );
  }
  // Accessible DESCRIPTION: a `<desc>` element (from accDescr).
  if (!/<desc[^>]*>[\s\S]*?<\/desc>/i.test(fig)) {
    fail(`${tag}: the build <svg> has no <desc> — the accessible description (accDescr) was lost (#13 FR-003)`);
  }

  // THEMED: at least one themeable colour references a --dk-diagram-* token …
  if (!DK_DIAGRAM_VAR_RE.test(fig)) {
    fail(
      `${tag}: the build <svg> references no var(--dk-diagram-*) themeable colour — the sentinel→var theme ` +
        `rewrite did not run (#13 FR-002)`,
    );
  }
  // … and NO raw sentinel hex escaped the rewrite (every themeable colour mapped).
  const figLower = fig.toLowerCase();
  for (const hex of BUILD_SENTINEL_HEXES) {
    if (figLower.includes(hex)) {
      fail(
        `${tag}: the build <svg> still contains the raw sentinel hex "${hex}" — the theme rewrite missed a ` +
          `themeable colour (it must be var(--dk-diagram-*)) (#13 FR-002)`,
      );
    }
  }

  // … and NO CHROMATIC raw hex escaped the rewrite (renata WP01 review, FR-002
  // completeness): the sentinel loop above catches the six sentinels, but a
  // Mermaid-DERIVED coloured shade (e.g. the research-D7 `#eef2ec` risk) is
  // neither a sentinel nor a grey and would ship un-themed while passing every
  // other check. Rule: any raw hex inside a build figure must be ACHROMATIC
  // (r==g==b — Mermaid's built-in greys/black like #000/#666/#999/#b9b9b9/#eaeaea,
  // which are identical in client mode and outside the six-token themeable
  // contract). A CHROMATIC raw hex is a themeable colour that the sentinel→var
  // rewrite missed — extend the sentinel table (config.ts SENTINEL_THEME_VARIABLES).
  for (const m of fig.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const hx = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
    const r = parseInt(hx.slice(0, 2), 16);
    const g = parseInt(hx.slice(2, 4), 16);
    const b = parseInt(hx.slice(4, 6), 16);
    if (!(r === g && g === b)) {
      fail(
        `${tag}: the build <svg> ships a CHROMATIC raw hex "#${m[1]}" — a themeable colour escaped the ` +
          `sentinel→var rewrite (it must be var(--dk-diagram-*)); extend the sentinel table (#13 FR-002)`,
      );
    }
  }

  // SHARED caption, in document order (caption after the <svg>).
  const captionSpan = `<span class="dk-diagram__desc">${spec.caption}</span>`;
  const captionIdx = fig.indexOf(captionSpan);
  if (captionIdx === -1) {
    fail(`${tag}: the <figcaption> description span "${spec.caption}" is absent — the shared caption did not survive (#13 FR-003)`);
  }
  const svgClose = fig.lastIndexOf('</svg>');
  if (!(svgClose !== -1 && svgClose < captionIdx)) {
    fail(`${tag}: the caption appears before the <svg> — figure/caption not in document order (#13)`);
  }
}

// --- diagram-build-render WP03 (#13): the out-of-frame DECK diagram figures -----
// The showcase deck carries THREE ```mermaid diagrams (title-slide pipeline +
// slide-two + inner-stack). In BUILD mode the deck's fences bake to static inline
// SVG exactly like a doc page (the shared markdown pipeline runs on the deck route
// too) and the client render owner is skipped (DeckLayout build-mode path); in
// CLIENT mode they stay `<pre class="mermaid">` sources rendered by reveal at
// runtime. This gate asserts the DECK figure like the docs build figure per the
// active mode (inline svg + accessible name + var() theme + no chromatic hex +
// caption in build; the client `<pre>`/no-static-svg shape in client).
const DECK_DIAGRAM_COUNT = 3;

/**
 * Assert one build-mode DECK figure carries the SAME contract as a docs build
 * figure, WITHOUT pinning the deck's own caption/title text (deck content is not
 * this gate's oracle): an inline `<svg>` (no `<pre class="mermaid">`), a non-empty
 * `<title>` accessible name, at least one `var(--dk-diagram-*)` themeable colour,
 * NO raw sentinel hex and NO chromatic raw hex left un-rewritten, and a
 * `<figcaption>` after the `<svg>` in document order.
 */
function assertDeckBuildFigure(fig, tag) {
  if (!/<svg[\s>]/i.test(fig)) {
    fail(`${tag} [BUILD]: the deck figure holds no inline <svg> — the build render did not run on the deck (#13 WP03 FR-001)`);
  }
  if (/<pre class="mermaid"/i.test(fig)) {
    fail(`${tag} [BUILD]: the deck figure still carries a <pre class="mermaid"> — a build-mode deck slide is a pure static <svg> (#13 WP03)`);
  }
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(fig);
  if (!titleMatch || titleMatch[1].trim() === '') {
    fail(`${tag} [BUILD]: the deck <svg> has no non-empty <title> — the accessible name was lost (#13 WP03 FR-003/NFR-004)`);
  }
  if (!DK_DIAGRAM_VAR_RE.test(fig)) {
    fail(`${tag} [BUILD]: the deck <svg> references no var(--dk-diagram-*) — the sentinel→var theme rewrite did not run on the deck (#13 WP03 FR-002)`);
  }
  const figLower = fig.toLowerCase();
  for (const hex of BUILD_SENTINEL_HEXES) {
    if (figLower.includes(hex)) {
      fail(`${tag} [BUILD]: the deck <svg> still contains the raw sentinel hex "${hex}" — the theme rewrite missed a themeable colour (#13 WP03 FR-002)`);
    }
  }
  for (const m of fig.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const hx = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
    const r = parseInt(hx.slice(0, 2), 16);
    const g = parseInt(hx.slice(2, 4), 16);
    const b = parseInt(hx.slice(4, 6), 16);
    if (!(r === g && g === b)) {
      fail(`${tag} [BUILD]: the deck <svg> ships a CHROMATIC raw hex "#${m[1]}" — a themeable colour escaped the sentinel→var rewrite (#13 WP03 FR-002)`);
    }
  }
  const capIdx = fig.search(/<figcaption\b/i);
  if (capIdx === -1) {
    fail(`${tag} [BUILD]: the deck figure has no <figcaption> — the shared caption did not survive (#13 WP03 FR-003)`);
  }
  const svgClose = fig.lastIndexOf('</svg>');
  if (!(svgClose !== -1 && svgClose < capIdx)) {
    fail(`${tag} [BUILD]: the caption appears before the <svg> — deck figure/caption not in document order (#13 WP03)`);
  }
}

/**
 * Assert the out-of-frame DECK's diagram figures are correct for the ACTIVE MODE
 * (#13 WP03, C-005 — mode-aware). Build: each of the THREE figures is a build
 * figure (see {@link assertDeckBuildFigure}). Client: each is the pre-#13 client
 * shape — a `<pre class="mermaid">` source with NO static `<svg>` (reveal renders
 * it in the browser). Fails loudly on a mixed corpus.
 */
function assertDeckDiagramFigures(deckHtml, mode) {
  const figures = extractDkDiagramFigures(deckHtml);
  if (figures.length !== DECK_DIAGRAM_COUNT) {
    fail(
      `deck diagrams: found ${figures.length} <figure class="dk-diagram"> in the showcase deck, expected ` +
        `${DECK_DIAGRAM_COUNT} (title-slide pipeline + slide-two + inner-stack) — #13 WP03`,
    );
  }
  figures.forEach((fig, i) => {
    const tag = `deck diagram ${i + 1}`;
    if (mode === 'build') {
      assertDeckBuildFigure(fig, tag);
      return;
    }
    if (!/<pre class="mermaid"/i.test(fig)) {
      fail(`${tag} [CLIENT]: no <pre class="mermaid"> source in the deck figure — the client deck source did not survive (#13 WP03)`);
    }
    if (/<svg[\s>]/i.test(fig)) {
      fail(`${tag} [CLIENT]: the STATIC deck figure carries a rendered <svg> — a client-mode deck renders in the browser, so the static HTML must hold the raw <pre> source (#13 WP03)`);
    }
  });
  if (mode === 'build') {
    ok(`deck diagrams [BUILD]: ${figures.length} static deck figures — inline <svg> + <title> name; every themeable colour a var(--dk-diagram-*), NO raw sentinel/chromatic hex; caption in order (#13 WP03 FR-001/002/003)`);
    return;
  }
  ok(`deck diagrams [CLIENT]: ${figures.length} deck figures carry the client <pre class="mermaid"> source, NO static <svg> (reveal renders client-side) (#13 WP03)`);
}

/**
 * Assert the PlantUML demonstrator's STATIC HTML is correct for the ACTIVE MODE
 * (#13 WP02, C-005 — mode-aware, never weakened):
 *   - **build** — exactly one `<figure class="dk-diagram">` holding an inline
 *     `<svg>` (no `<pre>`), reusing the SAME build-figure assertions as Mermaid:
 *     a `<title>` == the `' title:` accessible name, a `<desc>`, at least one
 *     `var(--dk-diagram-*)` fill, NO raw sentinel hex and NO chromatic raw hex
 *     (the shared sentinel→var rewrite covered every colour — PlantUML derives
 *     none), and the `<figcaption>` after the `<svg>` in document order. The
 *     figure carries no `plantuml.com` reference and no leftover PlantUML source
 *     PI (`<?plantuml-src …?>`, stripped by the figure builder).
 *   - **client** — PlantUML is BUILD-ONLY (no client renderer), so the fence
 *     stays a plain `language-plantuml` code block: NO `dk-diagram` figure and NO
 *     rendered `<svg>` on the page.
 */
async function assertPlantumlDemonstrator(distDir, mode) {
  const abs = path.join(distDir, PLANTUML_DEMO_RELPATH);
  await assertNonEmptyFile(abs, `plantuml demonstrator (${PLANTUML_DEMO_RELPATH})`);
  const html = await readTextOrFail(abs, `plantuml demonstrator (${PLANTUML_DEMO_RELPATH})`);
  const figures = extractDkDiagramFigures(html);

  if (mode === 'client') {
    if (figures.length !== 0) {
      fail(
        `plantuml demonstrator [CLIENT]: found ${figures.length} <figure class="dk-diagram"> block(s) — ` +
          `PlantUML is BUILD-ONLY, so in client mode a plantuml fence must stay a plain code block, not a ` +
          `rendered figure (#13 WP02, C-004)`,
      );
    }
    // The fence renders as an ordinary code block: Starlight's Expressive Code
    // tags it `data-language="plantuml"` (a `language-plantuml` class on the raw
    // markdown renderer is the alternative marker) — either proves the plantuml
    // fence stayed a plain code block, untouched, in client mode.
    if (!/data-language="plantuml"/.test(html) && !/class="[^"]*language-plantuml/.test(html)) {
      fail(
        `plantuml demonstrator [CLIENT]: no plantuml code block (no \`data-language="plantuml"\` / ` +
          `\`language-plantuml\`) — the plain fence did not survive (client mode leaves PlantUML untouched) (#13 WP02)`,
      );
    }
    ok(
      `plantuml demonstrator [CLIENT]: the plantuml fence is a plain code block (no dk-diagram figure) — ` +
        `PlantUML build-only (#13 WP02/C-004)`,
    );
    return;
  }

  // build mode
  if (figures.length !== 1) {
    fail(
      `plantuml demonstrator [BUILD]: found ${figures.length} <figure class="dk-diagram"> block(s), expected 1 ` +
        `(one plantuml diagram) — #13 WP02 FR-006`,
    );
  }
  const fig = figures[0];
  const tag = 'plantuml demonstrator [BUILD]: figure 1 (self-hosted component diagram)';
  // Reuse the SHARED build-figure assertions (same figure/caption/theme contract
  // as a build Mermaid figure). PlantUML always names via `' title:` (never the
  // description fallback), so `nameIsFallback: false`.
  assertBuildDiagramFigure(fig, {
    what: 'plantuml component diagram',
    accName: PLANTUML_ACC_NAME,
    caption: PLANTUML_CAPTION,
    nameIsFallback: false,
  }, tag);

  // C-001: the rendered figure references no plantuml.com URL, and the PlantUML
  // source PI was stripped (we control the emitted SVG, not the server's raw dump).
  if (PLANTUML_COM_URL_RE.test(fig)) {
    fail(`${tag}: the rendered figure references a plantuml.com URL — the self-hosted server must be the only endpoint (#13 C-001)`);
  }
  if (fig.includes('<?plantuml-src') || fig.includes('plantuml-src')) {
    fail(`${tag}: the figure still carries the PlantUML source PI (\`<?plantuml-src …?>\`) — it must be stripped from the emitted SVG (#13 WP02)`);
  }
  ok(
    `plantuml demonstrator [BUILD]: 1 dk-diagram figure — inline <svg> + <title>/<desc> accessible name; every ` +
      `themeable colour a var(--dk-diagram-*), NO raw sentinel/chromatic hex; caption in order; no plantuml.com, ` +
      `no source PI (#13 WP02 FR-006/007/008, C-001)`,
  );
}

/**
 * C-001 (#13) — the public plantuml.com endpoint is NEVER contacted. Two proofs:
 *   (a) the SHIPPED toolkit sources (everything under `src/lib`) contain no plantuml.com
 *       URL and the default server (`DEFAULT_PLANTUML_SERVER_URL`, found wherever it is defined) is SELF-HOSTED (a localhost/private
 *       host), so a default build cannot reach the public endpoint; and
 *   (b) no built artifact (the plantuml page + every shipped `_astro` asset)
 *       references a plantuml.com URL at runtime.
 * Both use the URL-position matcher, so prose that merely names "plantuml.com"
 * (this file, the example page, the config's own guard message) never false-fails.
 */
async function assertNoPlantumlDotCom(distDir) {
  // (a) The shipped sources: no plantuml.com URL anywhere in src/lib; self-hosted default.
  const sources = checkPlantumlSources(TOOLKIT_LIB_DIR);
  if (!sources.ok) fail(sources.message);
  const defaultServer = sources.defaultServer;

  // (b) No built artifact references a plantuml.com URL.
  const demoAbs = path.join(distDir, PLANTUML_DEMO_RELPATH);
  const demoHtml = await readTextOrFail(demoAbs, `plantuml demonstrator (${PLANTUML_DEMO_RELPATH})`);
  if (PLANTUML_COM_URL_RE.test(demoHtml)) {
    fail(`no-plantuml.com: the built plantuml demonstrator references a plantuml.com URL — C-001 (#13)`);
  }
  const astroDir = path.join(distDir, '_astro');
  let astroEntries = [];
  try {
    astroEntries = await readdir(astroDir);
  } catch {
    astroEntries = [];
  }
  for (const n of astroEntries) {
    if (!/\.(js|css)$/.test(n)) continue;
    const asset = await readFile(path.join(astroDir, n), 'utf8');
    if (PLANTUML_COM_URL_RE.test(asset)) {
      fail(`no-plantuml.com: shipped asset _astro/${n} references a plantuml.com URL — C-001 (#13)`);
    }
  }
  ok(
    `no-plantuml.com: config default server is self-hosted (${defaultServer}); no plantuml.com URL in the ` +
      `config or any built artifact (#13 C-001)`,
  );
}

/**
 * PAGE-SCOPED NFR-001 proof (#13, build mode): the given page ships NO diagram
 * runtime. Read the page's directly-referenced `_astro/*.js` chunks and assert
 * none carry the client render owner entry point (`initDiagrams`) or a bundled
 * `mermaid*.js` reference — so the page pulls no Mermaid at runtime. Un-fakeable
 * and scoped to this page: the deck's own runtime chunk (out of scope this slice)
 * is never referenced from a doc page, so it does not false-fail here.
 */
async function assertPageShipsNoDiagramRuntime(distDir, relpath) {
  const abs = path.join(distDir, relpath);
  const html = await readTextOrFail(abs, `build-render page (${relpath})`);
  const refs = [...html.matchAll(/(?:src|href)="([^"]*\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    // Map the (possibly base-prefixed) href back to the on-disk chunk.
    const name = ref.slice(ref.indexOf('/_astro/') + '/_astro/'.length);
    const chunkAbs = path.join(distDir, '_astro', name);
    let js;
    try {
      js = await readFile(chunkAbs, 'utf8');
    } catch {
      continue; // a preload for a chunk not on disk (unexpected) — skip, not fail.
    }
    if (/initDiagrams/.test(js)) {
      fail(
        `no-runtime [BUILD]: ${relpath} references chunk _astro/${name} which carries the client render owner ` +
          `(\`initDiagrams\`) — a build-render doc page must inject NO diagram runtime (#13 NFR-001)`,
      );
    }
    if (/\bmermaid[.\-][\w.-]*\.js\b/i.test(js)) {
      fail(
        `no-runtime [BUILD]: ${relpath} references chunk _astro/${name} which imports a mermaid runtime chunk — ` +
          `a build-render doc page must ship zero Mermaid runtime (#13 NFR-001)`,
      );
    }
  }
}

/**
 * BD-4 / #13 C-002 — the diagram deps are pinned to exact versions, and the
 * shipped Mermaid runtime posture matches the ACTIVE MODE (mode-aware, C-005):
 *   - manifest declares the EXACT pins (both `mermaid` and `@beoe/rehype-mermaid`),
 *     the lockfile resolves them — in BOTH modes (the client fallback keeps its
 *     `mermaid` pin regardless);
 *   - **client** mode: `mermaid` MUST be bundled as an `_astro/mermaid*.js` chunk
 *     (self-contained, no CDN) — the pre-#13 assertion;
 *   - **build** mode: NO `_astro/mermaid*.js` runtime chunk ships at all (the
 *     figure is a static SVG; NFR-001) — the inverted, un-weakened assertion.
 * The no-CDN scan runs in both modes (a stray CDN mermaid URL fails either way).
 */
async function assertPinnedDepsNoCdn(distDir, mode) {
  // (a) Manifest declares the EXACT pins (no `^`/`~` range).
  const manifestText = await readTextOrFail(TOOLKIT_MANIFEST, `toolkit manifest (${TOOLKIT_MANIFEST})`);
  let manifest;
  try {
    manifest = JSON.parse(manifestText);
  } catch (err) {
    fail(`pinned deps: toolkit manifest is not valid JSON (${err.message}) — BD-4`);
  }
  const declared = { ...(manifest.dependencies ?? {}), ...(manifest.devDependencies ?? {}) };
  for (const [name, version] of Object.entries(PINNED_DIAGRAM_DEPS)) {
    if (declared[name] !== version) {
      fail(
        `pinned deps: src/package.json declares "${name}": ${JSON.stringify(declared[name])}, expected the exact ` +
          `pin ${JSON.stringify(version)} (no range) — a floating diagram dep breaks the reproducible build (BD-4/NFR-004)`,
      );
    }
  }

  // (b) Lockfile RESOLVES those same versions. The package key is `name@version:`
  // for a bare name and QUOTED (`'@scope/name@version':`) for a scoped one, so
  // accept both the unquoted and the quoted-key forms.
  const lockText = await readTextOrFail(PNPM_LOCKFILE, `pnpm lockfile (${PNPM_LOCKFILE})`);
  for (const [name, version] of Object.entries(PINNED_DIAGRAM_DEPS)) {
    const key = `${name}@${version}`;
    if (!lockText.includes(`${key}:`) && !lockText.includes(`${key}':`)) {
      fail(
        `pinned deps: pnpm-lock.yaml has no resolved \`${key}:\` entry — the lockfile does not ` +
          `resolve the pinned version (BD-4/#13 C-002)`,
      );
    }
  }

  // (c) No shipped JS asset pulls mermaid from a CDN; mermaid is bundled locally.
  const astroDir = path.join(distDir, '_astro');
  let astroEntries;
  try {
    astroEntries = await readdir(astroDir);
  } catch (err) {
    fail(`no-CDN: could not read ${path.join('_astro')} (${err.code ?? err.message}) — BD-4`);
  }
  const jsAssets = astroEntries.filter((f) => f.endsWith('.js'));
  const hasBundledMermaid = astroEntries.some((f) => /^mermaid.*\.js$/i.test(f));
  if (mode === 'build') {
    // BUILD mode (NFR-001) — PAGE-SCOPED: the build-render DOC page (demonstrator)
    // must ship ZERO diagram runtime. A page pulls Mermaid only via the injected
    // client render owner (`initDiagrams`, which dynamic-imports the mermaid
    // chunk); build mode injects NO owner, so the demonstrator's own page chunks
    // carry no `initDiagrams` and load no mermaid. This is scoped to the doc page
    // rather than the whole `_astro/` dir ON PURPOSE: the out-of-frame DECK still
    // client-renders in this slice (WP03 converts it), so a global `mermaid*.js`
    // chunk legitimately exists for the deck — but it must NOT reach a doc page.
    await assertPageShipsNoDiagramRuntime(distDir, DEMO_RELPATH);
  } else if (!hasBundledMermaid) {
    // CLIENT mode: mermaid must be BUNDLED (self-contained), not fetched from a CDN.
    fail(
      `no-CDN [CLIENT]: no bundled \`_astro/mermaid*.js\` chunk — mermaid must be BUNDLED (self-contained), not ` +
        `fetched from a CDN at runtime (BD-4/NFR-004)`,
    );
  }
  for (const n of jsAssets) {
    const js = await readFile(path.join(astroDir, n), 'utf8');
    const hit = js.match(CDN_MERMAID_RE);
    if (hit) {
      fail(`no-CDN: shipped asset _astro/${n} references a CDN mermaid URL (${hit[0]}) — mermaid must be bundled, no external runtime request (BD-4/NFR-004)`);
    }
  }
  if (mode === 'build') {
    ok(
      `pinned deps + no runtime [BUILD]: mermaid@${PINNED_DIAGRAM_DEPS.mermaid} + @beoe/rehype-mermaid@` +
        `${PINNED_DIAGRAM_DEPS['@beoe/rehype-mermaid']} pinned (manifest + lockfile); the build-render doc page ` +
        `ships NO diagram runtime (no initDiagrams/mermaid on ${DEMO_RELPATH}); no CDN reference in ` +
        `${jsAssets.length} shipped JS asset(s) (#13 C-002/NFR-001)`,
    );
    return;
  }
  ok(
    `pinned deps + no CDN [CLIENT]: mermaid@${PINNED_DIAGRAM_DEPS.mermaid} + @beoe/rehype-mermaid@` +
      `${PINNED_DIAGRAM_DEPS['@beoe/rehype-mermaid']} pinned (manifest + lockfile), mermaid bundled locally, ` +
      `no CDN reference in ${jsAssets.length} shipped JS asset(s) (BD-4/NFR-002)`,
  );
}

// ---------------------------------------------------------------------------
// markua-syntax-support WP10 — Markua verification gates over the built dist.
// The named non-fakeable gates (plan IC-06): the T>→starlight-aside--tip
// ordering lock, the identity-anchored figure width:75% __ASTRO_IMAGE_
// round-trip, the no-new-client-JS footprint, per-variant discriminators, and
// the SC-005 coverage manifest that maps each of the 35 data-model rows to a
// specific dist-level assertion that fails RED if that row's behaviour
// regresses. The byte-identical three-form proof (rows 5–14) and the axe scan
// are Playwright's (tests/a11y/markua.spec.ts); the preset-off literal-text
// portability (SC-003) and the malformed build-exits-0 warning (NFR-002) are
// the build-result gate (src/scripts/assert-markua-builds.mjs) — they need a
// second/cold build, not a dist read.
const MARKUA_SHOWCASE_RELPATH = path.join('guides', 'markua-showcase', 'index.html');
const MARKUA_MALFORMED_RELPATH = path.join('guides', 'markua-malformed', 'index.html');

/** Count non-overlapping occurrences of a literal needle. */
function countOccurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

/** The FIRST `<figure class="dk-figure …">…</figure>` block whose figcaption text
 * equals `caption` — identity-anchored (never a whole-file substring scan). */
function figureByCaption(html, caption) {
  const figRe = /<figure\b[^>]*\bclass="[^"]*\bdk-figure\b[^"]*"[^>]*>[\s\S]*?<\/figure>/g;
  for (const block of html.match(figRe) ?? []) {
    if (block.includes(`<figcaption class="dk-figure__caption">${caption}</figcaption>`)) {
      return block;
    }
  }
  return null;
}

/** The `<img …>` tag inside a figure block, or null. */
function imgTagOf(figureBlock) {
  const m = figureBlock.match(/<img\b[^>]*>/);
  return m ? m[0] : null;
}

/** The FIRST `<figure class="dk-figure …">…</figure>` block whose <img> `src`
 * contains `srcSubstr` — identity-anchored by image source, boundary-safe (each
 * figure block is matched whole, so it never spans across two figures). */
function figureByImgSrc(html, srcSubstr) {
  const figRe = /<figure\b[^>]*\bclass="[^"]*\bdk-figure\b[^"]*"[^>]*>[\s\S]*?<\/figure>/g;
  for (const block of html.match(figRe) ?? []) {
    const img = imgTagOf(block);
    if (img && img.includes(srcSubstr)) return block;
  }
  return null;
}

async function assertMarkuaArtifacts(distDir) {
  const showcaseAbs = path.join(distDir, MARKUA_SHOWCASE_RELPATH);
  const malformedAbs = path.join(distDir, MARKUA_MALFORMED_RELPATH);
  await assertNonEmptyFile(showcaseAbs, `markua showcase (${MARKUA_SHOWCASE_RELPATH})`);
  await assertNonEmptyFile(malformedAbs, `markua malformed (${MARKUA_MALFORMED_RELPATH})`);
  const showcase = await readTextOrFail(showcaseAbs, `markua showcase (${MARKUA_SHOWCASE_RELPATH})`);
  const malformed = await readTextOrFail(malformedAbs, `markua malformed (${MARKUA_MALFORMED_RELPATH})`);

  // --- Named gate: ordering lock (T> → starlight-aside--tip). A `T>` renders a
  // NATIVE Starlight tip aside only because the markua remark plugins run BEFORE
  // Starlight's remarkAsides (integration prepends markua before starlight()).
  // A future array reorder makes this vanish — fails loudly (ADR-0030 Risk).
  if (!showcase.includes('starlight-aside--tip')) {
    fail(
      'markua ordering lock: no `starlight-aside--tip` in the showcase — a bare `T>` did NOT render as a ' +
        'native Starlight tip aside, so the markua plugins no longer run BEFORE remarkAsides (plugin reorder) — IC-06',
    );
  }

  // --- Named gate: identity-anchored figure __ASTRO_IMAGE_ round-trip. Locate
  // the palm-trees figure by its figcaption IDENTITY (NOT a substring scan for
  // "width:75%" anywhere), then on THAT figure's final optimised <img> assert
  // BOTH the width AND the alt survived — proving markuaFigure ran BEFORE
  // rehypeImages and both properties rode the __ASTRO_IMAGE_ marker (NFR-004).
  const palmFig = figureByCaption(showcase, 'Palm Trees');
  if (palmFig === null) {
    fail(
      'markua figure round-trip: no `<figure class="dk-figure">` with figcaption "Palm Trees" in the showcase — ' +
        'the local-image figure did not render (markuaFigure/markuaAttributes wiring) — rows 16/19',
    );
  }
  const palmImg = imgTagOf(palmFig);
  if (palmImg === null) {
    fail('markua figure round-trip: the "Palm Trees" figure has no <img> — the optimised image was lost — row 16');
  }
  if (!/style="[^"]*width:\s*75%/.test(palmImg)) {
    fail(
      `markua figure round-trip: the "Palm Trees" <img> has no \`width: 75%\` style — the {width:} did NOT survive ` +
        `the __ASTRO_IMAGE_ round-trip (markuaFigure must run BEFORE rehypeImages). img was: ${palmImg} — row 21/NFR-004`,
    );
  }
  if (!/alt="[^"]*palm-lined tropical beach/.test(palmImg)) {
    fail(
      `markua figure round-trip: the "Palm Trees" <img> lost its {alt:} value on the SAME optimised img — ` +
        `alt and width must survive together. img was: ${palmImg} — row 18/NFR-004`,
    );
  }
  if (!/src="[^"]*palm-trees[^"]*\.svg/.test(palmImg)) {
    fail(
      `markua figure round-trip: the "Palm Trees" <img> src is not the optimised local palm-trees asset — the ` +
        `local-optimise path did not run. img was: ${palmImg} — row 16`,
    );
  }

  // --- Named gate: no new client-side JavaScript (NFR-005). Asides, callouts,
  // figures and ids are build-time hast only — they ship ZERO client script.
  // Assert no emitted JS asset is a markua island and the showcase mounts none.
  const astroDir = path.join(distDir, '_astro');
  let astroFiles = [];
  try {
    astroFiles = await readdir(astroDir);
  } catch {
    astroFiles = [];
  }
  const markuaJs = astroFiles.filter((f) => f.endsWith('.js') && /markua|callout|dk-figure/i.test(f));
  if (markuaJs.length > 0) {
    fail(
      `markua footprint: emitted client JS chunk(s) ${JSON.stringify(markuaJs)} — the Markua seam must ship NO ` +
        `client script (asides/callouts/figures/ids are build-time hast only) — NFR-005`,
    );
  }
  if (/<script\b[^>]*\bsrc="[^"]*(markua|callout)[^"]*"/i.test(showcase)) {
    fail('markua footprint: the showcase mounts a markua/callout client <script> — the seam ships no client JS — NFR-005');
  }

  // --- Named gate: per-variant discriminators. Each of the SIX theme variants is
  // present as `<aside class="dk-callout dk-callout--{variant}">`, and each of the
  // FOUR native mapped asides is present — so a single broken variant goes RED,
  // not manifest-vacuously green.
  for (const variant of ['discussion', 'question', 'exercise', 'generic', 'center']) {
    const n = countOccurrences(showcase, `dk-callout dk-callout--${variant}"`);
    if (n !== 3) {
      fail(
        `markua variant discriminator: expected exactly 3 \`dk-callout--${variant}\` theme callouts (the three-form ` +
          `equivalence trio), found ${n} — a broken input form or variant routing — rows 5–14`,
      );
    }
  }
  if (countOccurrences(showcase, 'dk-callout dk-callout--aside"') < 3) {
    fail('markua variant discriminator: fewer than 3 `dk-callout--aside` — the aside three-form trio is incomplete — rows 5–14');
  }
  for (const variant of ['tip', 'caution', 'danger', 'note']) {
    const n = countOccurrences(showcase, `starlight-aside--${variant}`);
    if (n !== 3) {
      fail(
        `markua variant discriminator: expected exactly 3 native \`starlight-aside--${variant}\` asides (the three ` +
          `input forms of the mapped class), found ${n} — a broken fold or ordering regression — rows 5–14`,
      );
    }
  }

  // --- Named gate: markua-icon-render (FR-009 positive). The mapped icon
  // {icon: fa-lightbulb} resolves (→ "rocket") and emits the dk-callout__icon
  // child on the theme tip callout, carrying the resolved-name discriminator…
  if (!/<aside class="dk-callout dk-callout--tip" id="icon-tip">[\s\S]*?dk-callout__icon"[^>]*data-icon="rocket"/.test(showcase)) {
    fail(
      'markua icon render: the `{icon: fa-lightbulb}` tip (#icon-tip) has no `dk-callout__icon` child with ' +
        'data-icon="rocket" — the mapped icon did not resolve/render — row 32/FR-009',
    );
  }
  // …AND rendering the ACTUAL glyph: the resolved Starlight icon inlined as an
  // <svg class="dk-callout__icon-glyph"> inside that span (FR-009 requires the
  // mapped icon to RENDER, not merely be named by data-icon).
  if (!/data-icon="rocket"><svg[^>]*class="dk-callout__icon-glyph"[^>]*>\s*<path/.test(showcase)) {
    fail(
      'markua icon render: the #icon-tip icon span carries data-icon="rocket" but no inline ' +
        '`<svg class="dk-callout__icon-glyph">…<path>` glyph — the mapped icon must render a VISIBLE glyph, ' +
        'not just reserve the box — row 32/FR-009',
    );
  }

  // --- SC-005 coverage manifest: each data-model.md row → the SPECIFIC dist-level
  // assertion that FAILS RED if that row's behaviour regresses (not "a test
  // exists"). Rows 5–14 (byte-identical three-form) and the axe scan are the
  // Playwright spec's; row 33's build warning + row 35's preset-off portability
  // are the build-result gate's — cross-referenced here so the denominator is the
  // full 35-row matrix.
  const showcaseHas = (needle) => showcase.includes(needle);
  const COVERAGE_MANIFEST = [
    { row: 1, what: 'aside A> single-line', ok: () => /dk-callout--aside">[\s\S]*?This is a short aside\./.test(showcase) },
    { row: 2, what: 'aside A> multi + internal heading (title extracted)', ok: () => showcaseHas('dk-callout__title') && showcaseHas('Notes for the curious') },
    { row: 3, what: 'nested {aside} inside {aside}', ok: () => {
      const i = showcase.indexOf('id="a-wrapped-nested-aside"');
      const seg = i === -1 ? '' : showcase.slice(i, i + 1400);
      return countOccurrences(seg, 'dk-callout--aside"') >= 2; // parent + nested
    } },
    { row: 4, what: 'aside wrapping a fenced code block (code intact)', ok: () => showcaseHas('literal code, not a blockquote') },
    { row: '5-14', what: '10 callout classes × 3 forms (byte-identical)', ok: () =>
      ['tip', 'caution', 'danger', 'note'].every((v) => countOccurrences(showcase, `starlight-aside--${v}`) === 3) &&
      ['discussion', 'question', 'exercise', 'generic', 'center'].every((v) => countOccurrences(showcase, `dk-callout dk-callout--${v}"`) === 3),
      note: 'authoritative byte-identical proof is Playwright markua-three-form-equivalence' },
    { row: 15, what: 'mapped class + {#id} routes to theme hast, id survives', ok: () => showcaseHas('<aside class="dk-callout dk-callout--tip" id="pinned-tip">') },
    { row: 16, what: 'figure local optimised', ok: () => palmFig !== null && /src="[^"]*palm-trees[^"]*\.svg/.test(palmImg ?? '') },
    // #194: the web URL is the site's own public/macintosh.svg, so the
    // passthrough is still a real http(s) URL but loads from no other host.
    { row: 17, what: 'figure web-URL passthrough', ok: () => /<img\b[^>]*src="https:\/\/open-kitty\.github\.io\/doc-kitty\/macintosh\.svg"/.test(showcase) },
    { row: '18-25', what: 'figure attrs (alt/caption/title/width/height/align/class/#id)', ok: () => {
      // Local palm figure carries alt(18)/title(20)/width(21)/align→center(23)/class(24)/#id(25).
      const local = /alt="[^"]*palm-lined tropical beach/.test(palmImg ?? '') &&
        /title="[^"]*On the shore/.test(palmImg ?? '') &&
        /style="[^"]*width:\s*75%/.test(palmImg ?? '') &&
        (palmFig ?? '').includes('dk-figure--center') &&
        (palmFig ?? '').includes('featured') &&
        (palmFig ?? '').includes('id="palm-fig"');
      // Web mac figure (anchored by its src) carries caption-override(19)/
      // height(22)/align→left, and passes the web URL through unoptimised.
      const macFig = figureByImgSrc(showcase, 'https://open-kitty.github.io/doc-kitty/macintosh.svg');
      const macImg = macFig ? imgTagOf(macFig) : null;
      const web = macImg !== null &&
        /style="[^"]*height:\s*240/.test(macImg) &&
        (macFig ?? '').includes('dk-figure--left') &&
        (macFig ?? '').includes('The original Macintosh');
      return local && web;
    } },
    { row: 26, what: '{fullbleed:} silently ignored', ok: () => {
      const fig = figureByCaption(showcase, 'Lighthouse');
      return fig !== null && !/fullbleed/i.test(fig);
    } },
    { row: 27, what: 'crosslink id {#intro} + [text](#intro) resolves', ok: () => /<h2\b[^>]*id="intro"/.test(showcase) && showcaseHas('<a href="#intro">introduction</a>') },
    { row: 28, what: 'crosslink id collision — explicit wins (single #overview)', ok: () => countOccurrences(showcase, 'id="overview"') === 1 && showcaseHas('<a href="#overview">overview</a>') },
    { row: 29, what: 'auto heading id kept (no markua)', ok: () => /id="plain-heading-automatic-anchor"/.test(showcase) },
    { row: 30, what: 'span id [text]{#id} + link resolves', ok: () => showcaseHas('<span id="beach-span">the beach</span>') && showcaseHas('<a href="#beach-span">beach span</a>') },
    { row: 31, what: 'span id word{#id} trailing + link resolves', ok: () => showcaseHas('<span id="shoreline-span">shoreline</span>') && showcaseHas('<a href="#shoreline-span">shoreline span</a>') },
    { row: 32, what: 'mapped icon renders GLYPH (fa-lightbulb → rocket <svg>)', ok: () => /dk-callout--tip" id="icon-tip">[\s\S]*?data-icon="rocket"><svg[^>]*class="dk-callout__icon-glyph"[^>]*>\s*<path/.test(showcase) },
    { row: 33, what: 'unmapped icon dropped + build warning + exit 0', ok: () => malformed.includes('<aside class="dk-callout dk-callout--tip">') && !/(dk-callout--tip"[\s\S]{0,120}?dk-callout__icon)/.test(malformed),
      note: 'the `fa-obscure-name` build WARNING + exit-0 are asserted by assert-markua-builds.mjs (cold build)' },
    { row: 34, what: 'attr {#id} above {aside} wrapper lands on container', ok: () => showcaseHas('id="anchored-aside"') },
    { row: 35, what: 'malformed unbalanced wrapper stays literal; preset-off portability', ok: () => malformed.includes('{aside}'),
      note: 'the load-bearing literal-text SC-003 gate is preset-off in assert-markua-builds.mjs' },
  ];

  const failedRows = [];
  for (const entry of COVERAGE_MANIFEST) {
    let passed = false;
    try {
      passed = entry.ok() === true;
    } catch (err) {
      passed = false;
    }
    if (!passed) failedRows.push(`row ${entry.row} (${entry.what})`);
  }
  if (failedRows.length > 0) {
    fail(
      `markua SC-005 coverage manifest: ${failedRows.length} row(s) regressed — their fixture occurrence or the ` +
        `named failing-on-regression assertion is gone:\n  - ${failedRows.join('\n  - ')}`,
    );
  }

  ok(
    `markua: ordering lock (T>→starlight-aside--tip), identity-anchored figure width:75%+alt __ASTRO_IMAGE_ ` +
      `round-trip, no client JS, 6 theme + 4 native variant discriminators, icon-render, and all ` +
      `${COVERAGE_MANIFEST.length} SC-005 coverage-matrix groups pass (rows 5–14 byte-identical proof in Playwright)`,
  );
}

// ---------------------------------------------------------------------------
// diagram-component-css WP01 — T006 build-artifact gates (#59/#60/#68).
//
// Both gates close the mutation-dead zone D5 identified: today's 7 diagram
// gates all match INSIDE `<figure>` and none check for a wrapping `<pre>` or
// for CSS delivery, so #59 and #68 shipped with nothing red. Each function
// below is self-contained (does its own file reads) so it is independently
// provable RED on the pre-fix build (T001-T004 not yet landed) and GREEN
// after — not merely riding along inside another assertion's success.
// ---------------------------------------------------------------------------

// The historic double-wrap defect (#59): a still-`code`-typed mermaid mdast
// node's `hName` projection ran through mdast-util-to-hast's `code` handler,
// which unconditionally wraps its own output in an EXTRA outer `<pre>` —
// producing `<pre><figure class="dk-diagram">…</figure></pre>`. This is the
// exact pattern quickstart.md's manual verification grep checks
// (`<pre[^>]*>\s*<figure[^>]*dk-diagram`); asserted here as a build gate so a
// regression fails CI, not just a human's spot-check.
const PRE_WRAPS_DK_DIAGRAM_RE = /<pre\b[^>]*>\s*<figure\b[^>]*\bdk-diagram\b/;

/** Fail if `html` contains a `<pre>` directly wrapping a `<figure class="dk-diagram">`
 * (the #59 double-wrap defect). `label` names the page in the failure message. */
function assertNoPreWrapsDkDiagram(html, label) {
  const hit = PRE_WRAPS_DK_DIAGRAM_RE.exec(html);
  if (hit) {
    fail(
      `${label}: found "${hit[0]}…" — a <pre> directly wraps <figure class="dk-diagram"> (the #59 double-wrap ` +
        `defect: a still-\`code\`-typed mermaid node's hName projection ran through mdast-util-to-hast's \`code\` ` +
        `handler, which adds its OWN outer <pre>) — FR-001/C-001`,
    );
  }
}

/**
 * T006 (#59, red-first): across ALL 3 diagram pages (deck, architecture/overview,
 * architecture/diagram-demonstrator) assert no `<pre>` directly wraps a
 * `<figure class="dk-diagram">` — the double-wrap defect the fence-transform
 * retype (T001) fixes at its origin. `architecture/overview` was, pre-WP01, in
 * NO test lane at all.
 */
async function assertNoStrayPreWrapsDiagramFigures(distDir) {
  const pages = [
    { relpath: path.join(DECK_SLUG, 'index.html'), label: `deck (${DECK_SLUG})` },
    { relpath: ARCH_OVERVIEW_RELPATH, label: `architecture overview (${ARCH_OVERVIEW_RELPATH})` },
    { relpath: DEMO_RELPATH, label: `diagram demonstrator (${DEMO_RELPATH})` },
  ];
  for (const { relpath, label } of pages) {
    const abs = path.join(distDir, relpath);
    await assertNonEmptyFile(abs, label);
    const html = await readTextOrFail(abs, label);
    assertNoPreWrapsDkDiagram(html, label);
  }
  ok(
    'diagram markup: no <pre> wraps <figure class="dk-diagram"> on the deck, architecture/overview, or ' +
      'the diagram demonstrator (#59/FR-001)',
  );
}

// ---------------------------------------------------------------------------
// gherkin-in-any-page (ADR-0051): the in-page Gherkin demonstrator, as a DIST
// TRIPWIRE. Structure, selection and accessibility are asserted once, in
// tests/a11y/gherkin.spec.ts (and the unit suites); this only proves the build
// ran the stage at all. Its four structured fences and four `::gherkin`
// includes must render as `.dk-gherkin` blocks and its one `gherkin raw` fence
// must stay a code block. Two LEAK checks matter most: Expressive Code marks
// every rendered fence with `<pre data-language="…">`, so exactly ONE `gherkin`
// pre (the raw one) proves no structured fence fell through to a code block;
// and no `::gherkin` in the page's TEXT outside `pre`/`code` proves no include
// fell through to Starlight's directive restoration (which prints an unhandled
// leaf directive back as a literal line). Either happens with an off preset, a
// dropped integration or a stage that skipped the page. (The page's own `md`
// block that SHOWS the directive syntax is a `pre`, so it is exempt by
// construction.) The include of init.feature must not show the file's `#`
// comments (03 §4.3), and the agent payload must carry the includes expanded.
const GHERKIN_DEMO_RELPATH = path.join('guides', 'scenarios-in-pages', 'index.html');
const GHERKIN_DEMO_MIN_BLOCKS = 7;
const GHERKIN_DEMO_RAW_FENCES = 1;
// Each include's source line (03 §4.6), in page order, and one step it expands
// to (as agent Markdown: the step's quoted argument is a code span).
const GHERKIN_DEMO_INCLUDES = [
  {
    lead: 'Source: ',
    path: 'scenarios/init/init.feature',
    step: '- **When** I run `"spec-kitty init app --non-interactive --ai claude"`',
  },
  {
    lead: 'From Declare a consignment to customs, ',
    path: 'features/shipping/declare-customs.feature',
    step: '- **When** the shipper lodges the declaration',
  },
  {
    lead: 'From Book a consignment, ',
    path: 'features/shipping/book-consignment.feature',
    step: '- **And** the sailing has 28 TEU remaining',
  },
  {
    lead: 'Source: ',
    path: 'features/shipping/declare-customs.feature',
    step: '- **And** the freight invoice carries a late-lodgement surcharge',
  },
];
// Text from init.feature's `#` comments: never rendered.
const GHERKIN_DEMO_COMMENT = 'Maintainer notes';

async function assertGherkinDemonstrator(distDir) {
  const label = `gherkin demonstrator (${GHERKIN_DEMO_RELPATH})`;
  const abs = path.join(distDir, GHERKIN_DEMO_RELPATH);
  await assertNonEmptyFile(abs, label);
  const html = await readTextOrFail(abs, label);

  const blocks = countOccurrences(html, '<div class="dk-gherkin">');
  if (blocks < GHERKIN_DEMO_MIN_BLOCKS) {
    fail(
      `${label}: ${blocks} rendered <div class="dk-gherkin"> block(s), expected at least ` +
        `${GHERKIN_DEMO_MIN_BLOCKS} — a \`\`\`gherkin fence was not transformed (is the \`gherkin\` preset on ` +
        `and the doc-kitty:gherkin-fence integration registered?)`,
    );
  }
  const gherkinPres = countOccurrences(html, '<pre data-language="gherkin"');
  if (gherkinPres !== GHERKIN_DEMO_RAW_FENCES) {
    fail(
      `${label}: ${gherkinPres} gherkin code block(s), expected exactly ${GHERKIN_DEMO_RAW_FENCES} (the ` +
        `\`gherkin raw\` fence) — ${gherkinPres > GHERKIN_DEMO_RAW_FENCES ? 'a structured fence leaked as code' : 'the raw fence was transformed'}`,
    );
  }
  const leaked = textOutsideCode(mainContent(html)).match(/::gherkin[^\n]{0,80}/);
  if (leaked) {
    fail(
      `${label}: literal ${JSON.stringify(leaked[0])} in the page text outside pre/code — a ::gherkin include ` +
        `was restored as text instead of rendered`,
    );
  }

  // Includes: each ends in its source line, naming its file.
  const sourceLines = [...html.matchAll(/<p class="dk-gherkin__source">([\s\S]*?)<\/p>/g)].map((m) => m[1]);
  if (sourceLines.length !== GHERKIN_DEMO_INCLUDES.length) {
    fail(
      `${label}: ${sourceLines.length} include source line(s) (p.dk-gherkin__source), expected ` +
        `${GHERKIN_DEMO_INCLUDES.length} — a ::gherkin include did not render (03 §4.6)`,
    );
  }
  GHERKIN_DEMO_INCLUDES.forEach((inc, i) => {
    const line = sourceLines[i] ?? '';
    if (!line.startsWith(inc.lead) || !line.includes(`<code dir="auto">${inc.path}</code>`)) {
      fail(
        `${label}: include #${i + 1} source line is ${JSON.stringify(line)}, ` +
          `expected "${inc.lead}" + \`${inc.path}\``,
      );
    }
  });
  if (html.includes(GHERKIN_DEMO_COMMENT)) {
    fail(`${label}: shows "${GHERKIN_DEMO_COMMENT}", a # comment of init.feature — comments never render (03 §4.3)`);
  }

  // The agent payload (/api/pages/<slug>.json, ADR-0051 decision 10) lists the
  // includes and carries them expanded as Markdown.
  const apiRel = path.join('api', 'pages', 'guides', 'scenarios-in-pages.json');
  const payload = JSON.parse(await readTextOrFail(path.join(distDir, apiRel), `${label} agent payload`));
  const expectedRefs = [
    { src: 'scenarios/init/init.feature' },
    { src: 'features/shipping/declare-customs.feature', scenario: 'Hold a declaration lodged after the cut-off' },
    { src: 'features/shipping/book-consignment.feature', tags: '@smoke @edge' },
    { src: 'features/shipping/declare-customs.feature' },
  ];
  if (JSON.stringify(payload.includes) !== JSON.stringify(expectedRefs)) {
    fail(`${apiRel}: includes is ${JSON.stringify(payload.includes)}, expected ${JSON.stringify(expectedRefs)}`);
  }
  for (const inc of GHERKIN_DEMO_INCLUDES) {
    for (const needle of [`${inc.lead}\`${inc.path}\``, inc.step]) {
      if (!String(payload.markdown).includes(needle)) {
        fail(`${apiRel}: the markdown lacks ${JSON.stringify(needle)} — the include of ${inc.path} was not expanded`);
      }
    }
  }

  // The rules must reach the page too: a structured block with no stylesheet
  // still passes the markup checks above.
  const astroDir = path.join(distDir, '_astro');
  const cssFiles = (await readdir(astroDir)).filter((f) => f.endsWith('.css'));
  const gherkinSheets = [];
  for (const f of cssFiles) {
    if ((await readFile(path.join(astroDir, f), 'utf8')).includes('.dk-gherkin__kw')) gherkinSheets.push(f);
  }
  const linked = linkedStylesheetHrefs(html).some((href) => gherkinSheets.some((f) => href.includes(f)));
  if (!linked) {
    fail(
      `${label}: links no stylesheet containing \`.dk-gherkin__kw\` rules (bundled in ` +
        `${JSON.stringify(gherkinSheets)}) — the component sheet is not reaching the page`,
    );
  }
  ok(
    `gherkin demonstrator: ${blocks} structured .dk-gherkin block(s), exactly ${GHERKIN_DEMO_RAW_FENCES} raw ` +
      `gherkin code block, no ::gherkin text outside code, ${GHERKIN_DEMO_INCLUDES.length} includes with their ` +
      `source lines (no # comment shown; expanded in the agent payload), component CSS linked`,
  );
}

// ---------------------------------------------------------------------------
// gherkin scenario results (ADR-0055), as a DIST TRIPWIRE: the example site's
// `gherkin.results` report (example/reports/cucumber.ndjson) must reach a
// generated feature page (added at render time; the committed Markdown has no
// results) and an include, and its run must reach the scenario index. The
// report holds failure messages and CI paths: none of them may reach a page.
// Statuses and markup are asserted in gherkin-results-render.test.ts.
const GHERKIN_RESULTS_PAGES = [
  {
    rel: path.join('behaviour', 'shipping', 'book-consignment', 'index.html'),
    summary: 'Results: 1 failed, 1 pending, 3 passed',
    statuses: ['passed', 'failed', 'pending'],
  },
  {
    rel: path.join('behaviour', 'shipping', 'track-consignment', 'index.html'),
    summary: 'Results: 2 not run',
    statuses: ['not-run'],
    // The `@wip` feature is a draft (SCENARIO_DRAFT_FEATURE_ID): built, and so
    // checked, only when drafts are published. With drafts off it must be absent.
    draft: true,
  },
  {
    rel: path.join('behaviour', 'hr', 'request-leave', 'index.html'),
    summary: 'Results: 4 passed',
    statuses: ['passed'],
    label: 'Passed on retry',
  },
  { rel: GHERKIN_DEMO_RELPATH, summary: 'Results: 1 undefined, 4 passed', statuses: ['undefined'] },
];
// Text from the report that only a leak could put on a page. The scan covers all
// of dist, so example pages must not quote these strings or the gate fails.
const GHERKIN_RESULTS_LEAKS = ['AssertionError', 'allowance service timed out', '/home/runner', 'steps/steps.js'];

async function assertGherkinResults(distDir, publishDrafts) {
  for (const page of GHERKIN_RESULTS_PAGES) {
    const label = `gherkin results (${page.rel})`;
    if (page.draft && !publishDrafts) {
      if (existsSync(path.join(distDir, page.rel))) {
        fail(`${label}: a draft page was built with draft publication off`);
      }
      continue;
    }
    const html = await readTextOrFail(path.join(distDir, page.rel), label);
    const summaries = [...html.matchAll(/<p class="dk-gherkin__results">([\s\S]*?)<\/p>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, ''),
    );
    if (!summaries.some((t) => t.startsWith(page.summary))) {
      fail(`${label}: no results summary "${page.summary}…" (found ${JSON.stringify(summaries)}) — gherkin.results did not reach the page`);
    }
    for (const status of page.statuses) {
      if (!html.includes(`<span class="dk-gherkin__status" data-status="${status}">`)) {
        fail(`${label}: no ${status} result badge (span.dk-gherkin__status[data-status="${status}"])`);
      }
    }
    if (page.label && !html.includes(page.label)) fail(`${label}: no "${page.label}" badge`);
    for (const leak of GHERKIN_RESULTS_LEAKS) {
      if (html.includes(leak)) fail(`${label}: shows "${leak}" from the report — only statuses may be published (ADR-0055)`);
    }
  }
  // Not only the results pages: no text file in the build (llms*.txt, agent pages,
  // the scenario index, feeds, sitemap) may carry the report's failure text.
  const textFiles = await textFilesUnder(distDir);
  for (const file of textFiles) {
    const text = await readFile(file, 'utf8');
    for (const leak of GHERKIN_RESULTS_LEAKS) {
      if (text.includes(leak)) {
        fail(`gherkin results (${path.relative(distDir, file)}): contains "${leak}" from the report — only statuses may be published (ADR-0055)`);
      }
    }
  }
  const index = JSON.parse(await readTextOrFail(path.join(distDir, SCENARIO_INDEX_RELPATH), 'scenario index'));
  if (index.results?.report !== 'reports/cucumber.ndjson' || index.results?.format !== 'messages') {
    fail(`${SCENARIO_INDEX_RELPATH}: results is ${JSON.stringify(index.results)}, expected the example report`);
  }
  const uncovered = index.features.filter((f) => f.results !== 'current').map((f) => f.id);
  if (uncovered.length > 0) fail(`${SCENARIO_INDEX_RELPATH}: no current results for ${uncovered.join(', ')}`);
  ok(
    `gherkin results: ${GHERKIN_RESULTS_PAGES.length} page(s) show their results summary and badges, no report ` +
      `detail leaked; the scenario index carries the run`,
  );
}

/** The `<main>` element's inner HTML (the whole page when there is none). */
function mainContent(html) {
  const m = /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html);
  return m ? m[1] : html;
}

/**
 * The text of an HTML fragment with every `pre`, `code`, `script` and `style`
 * element dropped and every tag removed (attributes included, so a copy
 * button's `data-code` never counts as text).
 */
function textOutsideCode(html) {
  return html
    .replace(/<(pre|code|script|style)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]*>/g, ' ');
}

/** Every `<link rel="stylesheet" href="…">` href on a page, attribute-order-agnostic. */
function linkedStylesheetHrefs(html) {
  const hrefs = [];
  const re = /<link\b[^>]*>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    if (!/\brel="stylesheet"/.test(tag)) continue;
    const hrefMatch = /\bhref="([^"]+)"/.exec(tag);
    if (hrefMatch) hrefs.push(hrefMatch[1]);
  }
  return hrefs;
}

/**
 * T006 (#60/#68, red-first): a branded docs page that renders a callout/diagram
 * must LINK a stylesheet that actually CONTAINS the corresponding component
 * rules — "bundled ≠ applied" is the false-green trap (a sheet merely existing
 * under `_astro/` proves nothing if the page never links it — #68; a page
 * linking SOME sheet proves nothing if that sheet lacks the rule — #60, the
 * stylesheet was never written). Checked on two identity-anchored pages: the
 * markua showcase (renders `.dk-callout`) and the diagram demonstrator
 * (renders `.dk-diagram__caption`).
 */
async function assertComponentCssDelivered(distDir) {
  const astroDir = path.join(distDir, '_astro');
  let cssFiles;
  try {
    cssFiles = (await readdir(astroDir)).filter((f) => f.endsWith('.css'));
  } catch (err) {
    fail(`component CSS delivery: could not read ${path.join('_astro')} (${err.code ?? err.message}) — #60/#68`);
  }

  const sheetsWithRule = async (selectorText) => {
    const hits = [];
    for (const f of cssFiles) {
      const css = await readFile(path.join(astroDir, f), 'utf8');
      if (css.includes(selectorText)) hits.push(f);
    }
    return hits;
  };

  const calloutSheets = await sheetsWithRule('.dk-callout');
  const diagramCaptionSheets = await sheetsWithRule('.dk-diagram__caption');

  if (calloutSheets.length === 0) {
    fail(
      `component CSS delivery: no shipped _astro/*.css contains \`.dk-callout\` rules — the component sheet was ` +
        `not built/bundled at all (#68)`,
    );
  }

  // Finding #1 (pre-merge review, red-first): a shipped sheet can contain the
  // `.dk-callout` SELECTOR text while every custom property those rules read
  // (`var(--dk-callout-bg)`, etc.) resolves to nothing, because the TOKEN
  // declarations were left behind in `theme.css` — a sheet the branded build
  // never links (its token-sheet slot is replaced by the generated brand
  // sheet, which does not emit `--dk-callout-*`). "Rules present" is not
  // "rules applied": this asserts the DECLARATION (`--dk-callout-bg: value;`),
  // not just a `var(--dk-callout-bg)` USAGE, is present in a sheet that also
  // links from the branded page — i.e. the tokens the rules consume actually
  // ship. A `var(--dk-callout-bg)` reference has no trailing `:`, so this
  // regex (which requires the colon) cannot be satisfied by usage alone.
  const CALLOUT_TOKEN_DECLARATIONS = [
    /--dk-callout-bg:\s*[^;]+;/,
    /--dk-callout-border:\s*[^;]+;/,
    /--dk-callout-aside-accent:\s*[^;]+;/,
  ];
  const sheetsWithCalloutTokens = async () => {
    const hits = [];
    for (const f of cssFiles) {
      const css = await readFile(path.join(astroDir, f), 'utf8');
      if (CALLOUT_TOKEN_DECLARATIONS.every((re) => re.test(css))) hits.push(f);
    }
    return hits;
  };
  const calloutTokenSheets = await sheetsWithCalloutTokens();
  if (calloutTokenSheets.length === 0) {
    fail(
      `component CSS delivery: no shipped _astro/*.css declares the \`--dk-callout-*\` TOKENS ` +
        `(--dk-callout-bg/-border/-aside-accent) that \`.dk-callout\` rules consume — the rules are ` +
        `bundled (in ${JSON.stringify(calloutSheets)}) but the custom properties they read resolve to ` +
        `nothing on a branded build (no background, border-style: none, all variants render identically) ` +
        `— the tokens were left behind in a sheet the branded build never links (#68 finding #1)`,
    );
  }
  if (diagramCaptionSheets.length === 0) {
    fail(
      `component CSS delivery: no shipped _astro/*.css contains \`.dk-diagram__caption\` rules — the caption ` +
        `stylesheet is missing (#60)`,
    );
  }

  const showcaseAbs = path.join(distDir, MARKUA_SHOWCASE_RELPATH);
  await assertNonEmptyFile(showcaseAbs, `markua showcase (${MARKUA_SHOWCASE_RELPATH})`);
  const showcaseHtml = await readTextOrFail(showcaseAbs, `markua showcase (${MARKUA_SHOWCASE_RELPATH})`);
  const showcaseLinks = linkedStylesheetHrefs(showcaseHtml);
  const showcaseLinksCallout = showcaseLinks.some((href) => calloutSheets.some((f) => href.includes(f)));
  if (!showcaseLinksCallout) {
    fail(
      `component CSS delivery: the markua showcase (${MARKUA_SHOWCASE_RELPATH}) renders \`.dk-callout\` markup ` +
        `but links no stylesheet containing \`.dk-callout\` rules (bundled in ${JSON.stringify(calloutSheets)}, ` +
        `but not linked from this page's <head>) — the brand slot-0 replacement is dropping the component ` +
        `sheet (#68)`,
    );
  }
  // Finding #1: "rules present ≠ tokens resolve" — the showcase must link a
  // sheet that ALSO declares the `--dk-callout-*` tokens, not merely a sheet
  // that contains the rule selectors (see CALLOUT_TOKEN_DECLARATIONS above).
  const showcaseLinksCalloutTokens = showcaseLinks.some((href) =>
    calloutTokenSheets.some((f) => href.includes(f)),
  );
  if (!showcaseLinksCalloutTokens) {
    fail(
      `component CSS delivery: the markua showcase (${MARKUA_SHOWCASE_RELPATH}) links a \`.dk-callout\`-bearing ` +
        `sheet, but none of its linked sheets DECLARES the \`--dk-callout-*\` tokens those rules consume ` +
        `(token-declaring sheets bundled: ${JSON.stringify(calloutTokenSheets)}) — on this branded build the ` +
        `callout rules apply with every custom property unresolved (no background, no colour stripe) (#68 ` +
        `finding #1)`,
    );
  }

  const demoAbs = path.join(distDir, DEMO_RELPATH);
  await assertNonEmptyFile(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);
  const demoHtml = await readTextOrFail(demoAbs, `diagram demonstrator (${DEMO_RELPATH})`);
  const demoLinks = linkedStylesheetHrefs(demoHtml);
  const demoLinksDiagramCaption = demoLinks.some((href) => diagramCaptionSheets.some((f) => href.includes(f)));
  if (!demoLinksDiagramCaption) {
    fail(
      `component CSS delivery: the diagram demonstrator (${DEMO_RELPATH}) renders \`.dk-diagram\` figures but ` +
        `links no stylesheet containing \`.dk-diagram__caption\` rules (bundled in ` +
        `${JSON.stringify(diagramCaptionSheets)}, but not linked from this page's <head>) — the caption sheet ` +
        `is not reaching branded docs (#60/#68)`,
    );
  }

  ok(
    'component CSS delivery: the markua showcase links a `.dk-callout`-bearing sheet that ALSO declares the ' +
      '`--dk-callout-*` tokens those rules consume, the diagram demonstrator links a `.dk-diagram__caption`-' +
      'bearing sheet (#60/#68, finding #1)',
  );
}

// ---------------------------------------------------------------------------

async function main() {
  const { indexPath, rest: afterIndexPath } = takeIndexPathFlag(process.argv.slice(2));
  const { astroConfig, rest: siteArgs } = takeAstroConfigFlag(afterIndexPath);
  if (indexPath !== undefined) INDEX_RELPATH = indexPath;
  const indexLabel = INDEX_RELPATH.split(path.sep).join('/');
  let site;
  try {
    site = takeSiteFlags(siteArgs);
  } catch (err) {
    fail(err.message);
  }
  const distArg = site.rest[0];
  if (!distArg) {
    fail(
      'usage: node src/scripts/assert-build-artifacts.mjs <distDir> [--index-path <path relative to dist>] [--site-root <dir>] [--mode <mode>] [--env-dir <dir|false>] [--astro-config <file>]',
    );
  }
  const distDir = path.resolve(distArg);

  // Draft publication (FR-013..FR-016): resolved first, with the resolver the
  // build uses (process environment, then the site's env files, then on), so
  // the log opens with the value this gate checks the build against. The site
  // root is the one given, else the nearest Astro config above the output.
  let publishDrafts;
  // `--env-dir` decides and skips evaluation; otherwise the site config is
  // evaluated (once per run) and its `vite.envDir` is the build's (FR-010a).
  let { siteRoot } = site;
  let envDir = site.envDir;
  if (envDir === undefined) {
    try {
      ({ siteRoot, envDir } = evaluateGateConfig({
        checkedDir: distDir,
        siteRoot,
        astroConfig,
        tool: 'assert-build-artifacts',
      }));
    } catch (err) {
      // Fail closed: a config that cannot be evaluated (or a missing --astro-config file) is a
      // usage/config error, exit 2, never a guess at the env files.
      process.stderr.write(`${err instanceof ConfigEvalError ? evalRefusal(err, 'assert-build-artifacts') : err.message}\n`);
      process.exit(2);
    }
  }
  try {
    const resolved = resolveDraftPublicationForGate({ checkedDir: distDir, siteRoot, mode: site.mode, envDir });
    publishDrafts = resolved.publish;
    console.log(`assert-build-artifacts: ${resolved.summary}`);
  } catch (err) {
    // An env file that does not parse is a failed check (exit 1), as before.
    fail(err.message);
  }

  try {
    const info = await stat(distDir);
    if (!info.isDirectory()) fail(`distDir is not a directory: ${distDir}`);
  } catch {
    fail(`distDir does not exist: ${distDir} (did you run \`pnpm build\`?)`);
  }

  // 1) sitemap*.xml — present, non-empty, well-formed.
  const topLevel = await readdir(distDir);
  const sitemaps = topLevel.filter((f) => /^sitemap.*\.xml$/i.test(f)).sort();
  if (sitemaps.length === 0) {
    fail('sitemap: no sitemap*.xml file found at the dist root');
  }
  let sitemapUrlCount = 0;
  let draftSeenIn = null;
  for (const name of sitemaps) {
    const abs = path.join(distDir, name);
    await assertNonEmptyFile(abs, `sitemap ${name}`);
    const xml = await readTextOrFail(abs, `sitemap ${name}`);
    try {
      assertWellFormedXml(xml);
    } catch (err) {
      fail(`sitemap ${name}: not well-formed XML (${err.message})`);
    }
    // Count page URLs only: page entries are <url>…</url>; the sitemap index
    // uses <sitemap>…</sitemap>, so <url> never over-counts sub-sitemap refs.
    sitemapUrlCount += (xml.match(/<url\b/g) ?? []).length;
    if (xml.includes(DRAFT_ROUTE_MARKER)) draftSeenIn = name;
  }
  ok(`sitemap: ${sitemaps.length} file(s) present, non-empty, well-formed (${sitemaps.join(', ')})`);

  // #188 — the site root's sitemap <loc> and the home page's canonical both end in
  // `/` (the form GitHub Pages serves; the slash-less form is a 301). The root is
  // read from the home page's own canonical; every other page's form is untouched.
  const allLocs = [];
  for (const name of sitemaps) {
    const xml = await readTextOrFail(path.join(distDir, name), `sitemap ${name}`);
    for (const m of xml.matchAll(/<loc>([^<]*)<\/loc>/g)) allLocs.push(m[1]);
  }
  const homeHtml = await readTextOrFail(path.join(distDir, 'index.html'), 'home page');
  const canonicalTags = [...homeHtml.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/gi)].map((m) => m[0]);
  if (canonicalTags.length !== 1) {
    fail(`home page: expected exactly one canonical link, found ${canonicalTags.length} (#188)`);
  }
  const rootLoc = canonicalTags[0].match(/\bhref="([^"]*)"/i)?.[1] ?? '';
  if (!rootLoc.endsWith('/')) {
    fail(`home canonical "${rootLoc}" lacks the trailing slash (#188)`);
  }
  // Starlight drops every other <link> once a page head carries its own canonical,
  // so the home page must still have its favicon and sitemap links (#188).
  for (const rel of ['icon', 'sitemap']) {
    if (!new RegExp(`<link\\b[^>]*\\brel="(shortcut )?${rel}"`, 'i').test(homeHtml)) {
      fail(`home page: <link rel="${rel}"> is missing; the canonical fix must not drop the page's other links (#188)`);
    }
  }
  if (!allLocs.includes(rootLoc)) {
    fail(`sitemap: no <loc> equals the home canonical "${rootLoc}" (the root <loc> must carry the slash too, #188)`);
  }
  ok(`sitemap/canonical: root "${rootLoc}" carries the trailing slash in both (#188)`);

  // Draft-exclusion (INV-1 / WP02 filter): the draft route must be absent and
  // the page-URL count must equal the published set.
  if (draftSeenIn !== null) {
    fail(
      `sitemap: draft route "${DRAFT_ROUTE_MARKER}" is present in ${draftSeenIn} — ` +
        `the @astrojs/sitemap draft filter must exclude every doc_status:draft page`,
    );
  }
  if (sitemapUrlCount !== EXPECTED_SITEMAP_URL_COUNT) {
    fail(
      `sitemap: page-URL count is ${sitemapUrlCount}, expected ${EXPECTED_SITEMAP_URL_COUNT} ` +
        `(the published set: every published example page, generated ones included, plus the released OpenAPI ` +
        `reference pages; the unreleased \`main\` version's 4 are filtered, FR-015. The derivation is above ` +
        `EXPECTED_SITEMAP_URL_COUNT. If example content changed ` +
        `intentionally, update EXPECTED_SITEMAP_URL_COUNT and re-cross-check example/docs)`,
    );
  }
  ok(`sitemap: draft "${DRAFT_ROUTE_MARKER}" absent, ${sitemapUrlCount} page URL(s) (published set)`);

  // Draft publication (FR-013..FR-016): the draft page itself must match the
  // setting resolved at the top of this run. A mismatch is exactly the leak
  // this catches (the setting says off, yet the build emitted a draft).
  // Every draft route of the example, derived from `doc_status` in its docs
  // tree (never a list kept here), so a new draft page is covered the day it
  // is added. The known marker must be among them, or the derivation is broken.
  const draftSlugs = [...draftRoutesOf(EXAMPLE_DOCS_DIR, exampleIndexNames())]
    .map((route) => route.slice(1, -1))
    .sort();
  if (!draftSlugs.includes(DRAFT_ROUTE_MARKER)) {
    fail(
      `draft publication: "${DRAFT_ROUTE_MARKER}" is not among the draft routes read from ` +
        `${EXAMPLE_DOCS_DIR} (${draftSlugs.length} found) — the draft-route derivation is broken`,
    );
  }
  const draftPage = (slug) => path.join(distDir, slug, 'index.html');
  if (!publishDrafts) {
    const built = draftSlugs.filter((slug) => existsSync(draftPage(slug)));
    if (built.length > 0) {
      fail(
        `draft publication: ${DK_PUBLISH_DRAFTS_ENV} is off, but ${built.length} draft page(s) were ` +
          `built in ${distDir}: ${built.join(', ')} — with the setting off no draft page may be emitted`,
      );
    }
    // No built page may link to a draft either (FR-015). The href is matched
    // by its route ending, so the check holds with or without a site base.
    const linked = [];
    for (const file of await htmlFilesUnder(distDir)) {
      const html = await readFile(file, 'utf8');
      for (const slug of draftSlugs) {
        const href = new RegExp(`href="(?:/[^"/]+)?/${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?(?:[#?][^"]*)?"`);
        if (href.test(html)) linked.push(`${path.relative(distDir, file)} -> /${slug}/`);
      }
    }
    if (linked.length > 0) {
      fail(
        `draft publication: ${DK_PUBLISH_DRAFTS_ENV} is off, but ${linked.length} built page(s) link ` +
          `to a draft page that is not built: ${linked.join('; ')}`,
      );
    }
    ok(`draft publication [off]: none of the ${draftSlugs.length} draft pages is built or linked`);
  } else {
    for (const slug of draftSlugs) {
      if (!existsSync(draftPage(slug))) {
        fail(
          `draft publication: ${DK_PUBLISH_DRAFTS_ENV} is on, but the draft page "${slug}" ` +
            `is missing (${draftPage(slug)}) — was this dist built with the setting off?`,
        );
      }
      const draftHtml = await readTextOrFail(draftPage(slug), `draft page ${slug}`);
      if (!/<meta name="robots" content="noindex"\s*\/?>/.test(draftHtml)) {
        fail(`draft publication: the published draft "${slug}" carries no <meta name="robots" content="noindex"> (FR-016)`);
      }
      if (draftHtml.includes('data-pagefind-body')) {
        fail(`draft publication: the published draft "${slug}" has a data-pagefind-body region, so it would be indexed for search`);
      }
    }
    ok(`draft publication [on]: all ${draftSlugs.length} draft pages are built, marked noindex, and outside the search index`);
  }

  // 2) rss.xml — present, well-formed.
  const rssAbs = path.join(distDir, 'rss.xml');
  await assertNonEmptyFile(rssAbs, 'rss.xml');
  const rss = await readTextOrFail(rssAbs, 'rss.xml');
  try {
    assertWellFormedXml(rss);
  } catch (err) {
    fail(`rss.xml: not well-formed XML (${err.message})`);
  }
  ok('rss.xml: present and well-formed');
  // 2a) Every feed item carries a <pubDate> (#190): an undated item sorts
  // unpredictably in feed readers. A page with no date is left out of the feed.
  const rssItems = rss.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const undated = rssItems.filter((item) => !/<pubDate>[^<]+<\/pubDate>/.test(item));
  if (rssItems.length === 0) fail('rss.xml: the feed has no <item> elements');
  if (undated.length) {
    const links = undated.map((item) => item.match(/<link>([^<]*)<\/link>/)?.[1] ?? '(no link)');
    fail(`rss.xml: ${undated.length} of ${rssItems.length} item(s) have no <pubDate> (#190): ${links.join(', ')}`);
  }
  ok(`rss.xml: all ${rssItems.length} item(s) carry a <pubDate> (#190)`);

  // 3) llms.txt — present, non-empty.
  const llmsAbs = path.join(distDir, 'llms.txt');
  await assertNonEmptyFile(llmsAbs, 'llms.txt');
  ok('llms.txt: present and non-empty');
  // #189 — no empty `## ` heading (a section whose label resolved to '').
  const llmsHeadingText = await readTextOrFail(llmsAbs, 'llms.txt');
  if (/^##[ \t]*$/m.test(llmsHeadingText)) {
    fail('llms.txt: contains an empty `## ` section heading — the root section lost its label (#189)');
  }
  ok('llms.txt: no empty section heading');

  // 4) agent index JSON — valid JSON, expected top-level shape, pinned count.
  const indexAbs = path.join(distDir, INDEX_RELPATH);
  if (indexPath !== undefined && !existsSync(indexAbs)) {
    fail(
      `agent index: --index-path ${indexLabel} names no file under ${distDir}. The path is relative to dist, ` +
        `which does not nest the site base: drop any base prefix from it`,
    );
  }
  await assertNonEmptyFile(indexAbs, `agent index (${indexLabel})`);
  const indexText = await readTextOrFail(indexAbs, `agent index (${indexLabel})`);
  let index;
  try {
    index = JSON.parse(indexText);
  } catch (err) {
    fail(`agent index: not valid JSON (${err.message})`);
  }
  if (index === null || typeof index !== 'object' || Array.isArray(index)) {
    fail('agent index: top level is not a JSON object');
  }
  for (const [key, expectedType] of Object.entries(EXPECTED_INDEX_SHAPE)) {
    const value = index[key];
    const actualType = Array.isArray(value) ? 'array' : typeof value;
    if (!(key in index)) fail(`agent index: missing top-level key "${key}"`);
    if (actualType !== expectedType) {
      fail(`agent index: key "${key}" should be ${expectedType}, got ${actualType}`);
    }
  }
  if (index.count !== index.pages.length) {
    fail(`agent index: count (${index.count}) does not match pages.length (${index.pages.length})`);
  }
  if (index.count !== EXPECTED_INDEX_ENTRY_COUNT) {
    fail(
      `agent index: entry count is ${index.count}, expected ${EXPECTED_INDEX_ENTRY_COUNT} ` +
        `(pinned baseline for today's example content — if the change is intentional, ` +
        `update EXPECTED_INDEX_ENTRY_COUNT in this script and re-cross-check against example/docs)`,
    );
  }
  index.pages.forEach((page, idx) => {
    if (page === null || typeof page !== 'object' || Array.isArray(page)) {
      fail(`agent index: pages[${idx}] is not an object`);
    }
    for (const key of EXPECTED_PAGE_KEYS) {
      if (!(key in page)) fail(`agent index: pages[${idx}] missing required key "${key}"`);
      if (typeof page[key] !== 'string') {
        fail(`agent index: pages[${idx}].${key} should be a string, got ${typeof page[key]}`);
      }
    }
  });
  ok(`agent index: valid JSON, expected shape, ${index.count} entries (pinned)`);

  // 4a) Concrete agent-API version (WP05/T028 bump). Pinned to the exact value so a
  // silent re-bump or regress is caught, not just "some string" (agent-surface
  // contract / DIRECTIVE_018).
  if (index.version !== EXPECTED_AGENT_API_VERSION) {
    fail(
      `agent index: version is ${JSON.stringify(index.version)}, expected ` +
        `${JSON.stringify(EXPECTED_AGENT_API_VERSION)} — the enriched-record shape bump (raw slugs → ` +
        `resolved related objects + audience; UTC updated) must carry the pinned version (DIRECTIVE_018)`,
    );
  }
  ok(`agent index: version pinned to "${index.version}" (enriched-record contract)`);

  // 4b) BESPOKE shape for the ENRICHED array keys (agent-surface contract). These
  // are arrays of objects, so they cannot live in the string-type loop above.
  //   - related:  { ref, title, kind, doc_status }[]  — RESOLVED (never raw slugs)
  //   - audience: { profile, guidance_text }[]        — carried as authored
  // Asserted on EVERY page (the keys are always present, empty when unused), and at
  // least one page must actually carry a non-empty resolved `related` so the
  // enrichment is proven non-vacuously (the demonstrator does).
  let sawResolvedRelated = false;
  let sawAudience = false;
  index.pages.forEach((page, idx) => {
    if (!('related' in page) || !Array.isArray(page.related)) {
      fail(`agent index: pages[${idx}].related must be an array (enriched record), got ${typeof page.related}`);
    }
    if (!('audience' in page) || !Array.isArray(page.audience)) {
      fail(`agent index: pages[${idx}].audience must be an array (enriched record), got ${typeof page.audience}`);
    }
    for (const rel of page.related) {
      if (rel === null || typeof rel !== 'object' || Array.isArray(rel)) {
        fail(`agent index: pages[${idx}].related[] entry is not an object — related must be RESOLVED, not a raw slug string`);
      }
      for (const key of ['ref', 'title', 'kind', 'doc_status']) {
        if (typeof rel[key] !== 'string') {
          fail(
            `agent index: pages[${idx}].related[] missing/typed key "${key}" ` +
              `(resolved related is { ref, title, kind, doc_status }, all strings)`,
          );
        }
      }
      sawResolvedRelated = true;
    }
    for (const aud of page.audience) {
      if (aud === null || typeof aud !== 'object' || Array.isArray(aud)) {
        fail(`agent index: pages[${idx}].audience[] entry is not an object ({ profile, guidance_text })`);
      }
      for (const key of ['profile', 'guidance_text']) {
        if (typeof aud[key] !== 'string') {
          fail(`agent index: pages[${idx}].audience[] missing/typed key "${key}" (audience is { profile, guidance_text })`);
        }
      }
      sawAudience = true;
    }
  });
  if (!sawResolvedRelated) {
    fail(
      `agent index: no page carries a non-empty resolved \`related\` — the enrichment (resolveRelated in ` +
        `the route) is unexercised; the demonstrator must contribute at least one resolved related object`,
    );
  }
  if (!sawAudience) {
    fail(
      `agent index: no page carries a non-empty \`audience\` — the enriched audience field is unexercised; ` +
        `the demonstrator must contribute at least one audience entry`,
    );
  }
  ok(`agent index: enriched related[] ({ref,title,kind,doc_status}) + audience[] ({profile,guidance_text}) shapes valid`);

  // 4b2) Every `_links` href in dist/api/**/*.json resolves to a built file (#103).
  const builtRelOf = await assertAgentLinksResolve(distDir, index);
  await assertContentGraph(distDir, index, builtRelOf);
  assertOkfBundle(distDir);
  await assertTomClassification(distDir, index, builtRelOf);
  // The opt-in is the site config's (`tomAnnex: true`), read from the same evaluation as the env
  // dir above (cached per config); with `--env-dir` that evaluation was skipped, so it runs here.
  let tomAnnexOptedIn;
  try {
    const { config } = evaluateSiteConfig({
      siteRoot: siteRoot ?? (astroConfig === undefined ? findSiteRoot(distDir) : undefined),
      astroConfig,
      tool: 'assert-build-artifacts',
    });
    // No config at all cannot be read as "did not opt in": a classified site would then pass with no index.
    if (config === null) tomAnnexOptedIn = undefined;
    else tomAnnexOptedIn = config.tomAnnex === true;
  } catch (err) {
    process.stderr.write(`${err instanceof ConfigEvalError ? evalRefusal(err, 'assert-build-artifacts') : err.message}\n`);
    process.exit(2);
  }
  await assertTomAnnex(distDir, index, builtRelOf, tomAnnexOptedIn);

  // 4c) /api/bibliography.json — a catalog projection OUTSIDE page gating: valid
  // JSON, { version, count, records[] }, each record carrying id/title/url
  // (catalog-and-citation contract / FR-015).
  const biblioAbs = path.join(distDir, BIBLIOGRAPHY_ENDPOINT_RELPATH);
  await assertNonEmptyFile(biblioAbs, `bibliography endpoint (${BIBLIOGRAPHY_ENDPOINT_RELPATH})`);
  const biblioText = await readTextOrFail(biblioAbs, `bibliography endpoint (${BIBLIOGRAPHY_ENDPOINT_RELPATH})`);
  let biblio;
  try {
    biblio = JSON.parse(biblioText);
  } catch (err) {
    fail(`bibliography endpoint: not valid JSON (${err.message})`);
  }
  if (biblio === null || typeof biblio !== 'object' || Array.isArray(biblio)) {
    fail('bibliography endpoint: top level is not a JSON object');
  }
  if (typeof biblio.version !== 'string') {
    fail(`bibliography endpoint: "version" should be a string, got ${typeof biblio.version}`);
  }
  if (!Array.isArray(biblio.records)) {
    fail(`bibliography endpoint: "records" should be an array, got ${typeof biblio.records}`);
  }
  if (biblio.count !== biblio.records.length) {
    fail(`bibliography endpoint: count (${biblio.count}) does not match records.length (${biblio.records.length})`);
  }
  if (biblio.records.length === 0) {
    fail('bibliography endpoint: records is empty — the example bibliography catalog projects at least one record');
  }
  biblio.records.forEach((record, idx) => {
    if (record === null || typeof record !== 'object' || Array.isArray(record)) {
      fail(`bibliography endpoint: records[${idx}] is not an object`);
    }
    for (const key of EXPECTED_BIBLIOGRAPHY_RECORD_KEYS) {
      if (typeof record[key] !== 'string') {
        fail(`bibliography endpoint: records[${idx}].${key} should be a string, got ${typeof record[key]}`);
      }
    }
  });
  ok(`bibliography endpoint: valid JSON, { version, count, records[] }, ${biblio.count} record(s) with id/title/url`);

  // 4d) /api/scenarios.json — the scenario index (WP10). Valid JSON; features[]
  // equals the published generated feature pages (agent index cross-check + pin);
  // the draft feature is absent; one known scenario carries its exact anchor,
  // rule, tags, outline flag and trimmed step keywords; llms.txt advertises it.
  const scenariosAbs = path.join(distDir, SCENARIO_INDEX_RELPATH);
  await assertNonEmptyFile(scenariosAbs, `scenario index (${SCENARIO_INDEX_RELPATH})`);
  const scenariosText = await readTextOrFail(scenariosAbs, `scenario index (${SCENARIO_INDEX_RELPATH})`);
  let scenarioIndex;
  try {
    scenarioIndex = JSON.parse(scenariosText);
  } catch (err) {
    fail(`scenario index: not valid JSON (${err.message})`);
  }
  if (scenarioIndex === null || typeof scenarioIndex !== 'object' || !Array.isArray(scenarioIndex.features)) {
    fail('scenario index: top level is not an object with a "features" array');
  }
  // 0.4.0 (#183): the deprecated `generated_from` is gone and the shape is version 2.
  if ('generated_from' in scenarioIndex) {
    fail('scenario index: carries the removed `generated_from` field (removed in 0.4.0, #183)');
  }
  if (scenarioIndex.version !== '2') {
    fail(`scenario index: version is ${JSON.stringify(scenarioIndex.version)}, expected "2"`);
  }
  // `generated_by` names the Gherkin pipeline as an OKF tool actor (#182).
  const scenarioProducer = parseActor(scenarioIndex.generated_by);
  if (scenarioProducer?.kind !== 'tool' || scenarioProducer.name !== 'doc-kitty-gherkin') {
    fail(`scenario index: generated_by is ${JSON.stringify(scenarioIndex.generated_by)}, expected the OKF tool actor "doc-kitty-gherkin/<version>"`);
  }
  if (scenarioIndex.count !== scenarioIndex.features.length) {
    fail(`scenario index: count (${scenarioIndex.count}) does not match features.length (${scenarioIndex.features.length})`);
  }
  const specPages = index.pages.filter((page) => page.kind === 'Specification' && page.section === 'behaviour');
  if (scenarioIndex.features.length !== specPages.length) {
    fail(
      `scenario index: features.length (${scenarioIndex.features.length}) does not match the ` +
        `${specPages.length} published behaviour Specification page(s) in ${indexLabel}`,
    );
  }
  const scenarioIds = scenarioIndex.features.map((f) => f.id);
  const sortedIds = [...scenarioIds].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (scenarioIds.join('\n') !== sortedIds.join('\n')) {
    fail(`scenario index: features are not in code-unit id order (${scenarioIds.join(', ')})`);
  }
  if (scenariosText.includes(SCENARIO_DRAFT_FEATURE_ID)) {
    fail(`scenario index: the draft feature ${SCENARIO_DRAFT_FEATURE_ID} leaked past draft gating`);
  }
  // The example lists its feature pages in the RSS feed (sections.yaml `feeds`
  // includes `rss`); the draft feature stays out of it in either build mode.
  if (!rss.includes(`/${SCENARIO_KNOWN_FEATURE_ID}/`)) {
    fail(`rss.xml: the feature page ${SCENARIO_KNOWN_FEATURE_ID} is missing (the behaviour section feeds rss)`);
  }
  // A generated hub lists its children and carries no news of its own (#127).
  for (const hub of ['/behaviour/', '/behaviour/hr/', '/behaviour/shipping/', '/glossary/']) {
    if (rss.includes(`${hub}</link>`)) {
      fail(`rss.xml: the generated hub ${hub} is a feed item; generated hubs stay out of the feed (#127)`);
    }
  }
  if (rss.includes(SCENARIO_DRAFT_FEATURE_ID)) {
    fail(`rss.xml: the draft feature ${SCENARIO_DRAFT_FEATURE_ID} leaked past draft gating`);
  }
  const knownFeature = scenarioIndex.features.find((f) => f.id === SCENARIO_KNOWN_FEATURE_ID);
  if (!knownFeature) fail(`scenario index: ${SCENARIO_KNOWN_FEATURE_ID} is missing`);
  if (knownFeature.url !== `https://open-kitty.github.io/doc-kitty/${SCENARIO_KNOWN_FEATURE_ID}/`) {
    fail(`scenario index: ${SCENARIO_KNOWN_FEATURE_ID} url ${JSON.stringify(knownFeature.url)} does not carry the site base`);
  }
  const known = knownFeature.scenarios.find((sc) => sc.name === SCENARIO_KNOWN.name);
  if (!known) fail(`scenario index: scenario "${SCENARIO_KNOWN.name}" is missing from ${SCENARIO_KNOWN_FEATURE_ID}`);
  for (const [key, want] of Object.entries(SCENARIO_KNOWN)) {
    if (JSON.stringify(known[key]) !== JSON.stringify(want)) {
      fail(`scenario index: "${SCENARIO_KNOWN.name}".${key} is ${JSON.stringify(known[key])}, expected ${JSON.stringify(want)}`);
    }
  }
  if (!Array.isArray(known.steps) || known.steps.length === 0) {
    fail(`scenario index: "${SCENARIO_KNOWN.name}" has no steps`);
  }
  for (const step of known.steps) {
    if (typeof step.keyword !== 'string' || step.keyword === '' || step.keyword !== step.keyword.trim()) {
      fail(`scenario index: "${SCENARIO_KNOWN.name}" step keyword ${JSON.stringify(step.keyword)} is not trimmed`);
    }
  }
  const knownFeatureHtml = await readTextOrFail(
    path.join(distDir, SCENARIO_KNOWN_FEATURE_ID, 'index.html'),
    `feature page (${SCENARIO_KNOWN_FEATURE_ID})`,
  );
  if (!knownFeatureHtml.includes(`id="${SCENARIO_KNOWN.anchor}"`)) {
    fail(`scenario index: anchor #${SCENARIO_KNOWN.anchor} does not exist on the built ${SCENARIO_KNOWN_FEATURE_ID} page`);
  }
  const llmsForScenarios = await readTextOrFail(path.join(distDir, 'llms.txt'), 'llms.txt');
  if (llmsForScenarios.split('\n').filter((line) => line === SCENARIO_INDEX_LLMS_LINE).length !== 1) {
    fail(`scenario index: llms.txt does not advertise it exactly once (${JSON.stringify(SCENARIO_INDEX_LLMS_LINE)})`);
  }
  ok(
    `scenario index: valid JSON, ${scenarioIndex.features.length} feature(s) == published Specification pages, ` +
      `draft absent, "${SCENARIO_KNOWN.name}" → #${SCENARIO_KNOWN.anchor} (exists on page), advertised in llms.txt`,
  );

  // 5) README-as-index — a section README.md served at its directory route.
  const sectionIndexAbs = path.join(distDir, SECTION_INDEX_RELPATH);
  await assertNonEmptyFile(sectionIndexAbs, `README-as-index (${SECTION_INDEX_RELPATH})`);
  const sectionHtml = await readTextOrFail(sectionIndexAbs, `README-as-index (${SECTION_INDEX_RELPATH})`);
  if (!sectionHtml.includes(SECTION_INDEX_MARKER)) {
    fail(
      `README-as-index: ${SECTION_INDEX_RELPATH} does not contain the ${SECTION_INDEX_SOURCE} ` +
        `heading "${SECTION_INDEX_MARKER}" — the section README is not served at its directory route`,
    );
  }
  ok(`README-as-index: ${SECTION_INDEX_SOURCE} served at /adr/ (marker "${SECTION_INDEX_MARKER}" present)`);

  // README-as-index, Hub auto-list proof (SC-003b): with the hand table removed,
  // the built /adr/ HTML must still link ADR-0001 — that link can only come from
  // the `kind: Hub` layout auto-listing the sibling ADRs.
  if (!sectionHtml.includes(SECTION_INDEX_HUB_LINK)) {
    fail(
      `Hub auto-list: ${SECTION_INDEX_RELPATH} does not contain a link to "${SECTION_INDEX_HUB_LINK}" — ` +
        `after ${SECTION_INDEX_SOURCE} dropped its hand table, the kind: Hub layout must auto-list the ADRs ` +
        `(SC-003b); a missing link means the Hub is not rendering the ADR index`,
    );
  }
  ok(`Hub auto-list: /adr/ links ADR-0001 ("${SECTION_INDEX_HUB_LINK}") from the Hub layout, not a hand table (SC-003b)`);

  // 6) A known content page rendered to HTML.
  const knownAbs = path.join(distDir, KNOWN_PAGE_RELPATH);
  await assertNonEmptyFile(knownAbs, `known page (${KNOWN_PAGE_RELPATH})`);
  const knownHtml = await readTextOrFail(knownAbs, `known page (${KNOWN_PAGE_RELPATH})`);
  const looksLikeHtml = /<!doctype html/i.test(knownHtml) || /<html[\s>]/i.test(knownHtml);
  if (!looksLikeHtml) {
    fail(`known page: ${KNOWN_PAGE_RELPATH} does not look like a rendered HTML document`);
  }
  ok(`known page: ${KNOWN_PAGE_RELPATH} rendered to HTML`);

  // 6-h1) Exactly one <h1> per published page (#191): the page title. A leading
  // body `# Title` that repeats it must not render a second one. Redirect stubs
  // (meta refresh, no layout) carry no heading and are skipped.
  const h1Offenders = [];
  const h1Repeats = [];
  let h1Pages = 0;
  for (const abs of await htmlFilesUnder(distDir)) {
    const html = await readFile(abs, 'utf8');
    if (/<meta http-equiv="refresh"/i.test(html)) continue;
    h1Pages += 1;
    const rel = path.relative(distDir, abs).split(path.sep).join('/');
    const count = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (count !== 1) h1Offenders.push(`${rel} (${count})`);
    // A body `# Title` repeating the title is dropped, not demoted: no <h2> may
    // repeat the page title (a leading comment once hid the duplicate, #191).
    const title = html.match(/<h1 id="_top"[^>]*>([\s\S]*?)<\/h1>/)?.[1];
    const plain = (fragment) => fragment.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (title && [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].some(([, h2]) => plain(h2) === plain(title))) {
      h1Repeats.push(rel);
    }
  }
  if (h1Pages === 0) fail('one <h1> per page: no published HTML page was found to check (#191)');
  if (h1Offenders.length) {
    fail(
      `one <h1> per page: ${h1Offenders.length} page(s) do not have exactly one <h1> (#191): ` +
        `${h1Offenders.slice(0, 10).join(', ')}${h1Offenders.length > 10 ? ', …' : ''}`,
    );
  }
  if (h1Repeats.length) {
    fail(`one <h1> per page: ${h1Repeats.length} page(s) repeat their title as an <h2> (#191): ${h1Repeats.slice(0, 10).join(', ')}`);
  }
  ok(`one <h1> per page: all ${h1Pages} published HTML page(s) have exactly one <h1>, and none repeats it as an <h2> (#191)`);

  // 6-print) The print documents (ADR-0081, #380): exactly the ones the config and
  // sections.yaml enable, hidden from discovery, with unique ids and resolving links.
  await assertPrintArtifacts(distDir, { ok, fail });

  // 6a) diagrams — the published diagram demonstrator, asserted for the ACTIVE
  // render MODE (#13, C-005). The mode is detected once from the demonstrator's
  // own figure shape (inline <svg> ⇒ build; <pre class="mermaid"> ⇒ client) and
  // threaded into every diagram gate so all branches assert the SAME mode.
  const diagramMode = await detectDiagramMode(distDir);
  ok(`diagram render mode: ${diagramMode.toUpperCase()} (detected from the published demonstrator figure shape)`);
  await assertDiagramDemonstrator(distDir, diagramMode);

  // 6b) diagrams: pinned diagram deps + mode-aware runtime posture (BD-4/#13 C-002).
  await assertPinnedDepsNoCdn(distDir, diagramMode);

  // 6a2) diagram-build-render WP02 (#13): the PlantUML demonstrator, mode-aware
  // (build → themed accessible inline SVG; client → plain code fence), plus the
  // C-001 never-plantuml.com proof over the config + built artifacts.
  await assertPlantumlDemonstrator(distDir, diagramMode);
  await assertNoPlantumlDotCom(distDir);

  // 6b2) diagram-component-css WP01 (#59/T006, red-first): no <pre> wraps
  // <figure class="dk-diagram"> across all 3 diagram pages.
  await assertNoStrayPreWrapsDiagramFigures(distDir);

  // 6b3) diagram-component-css WP01 (#60/#68/T006, red-first): component CSS is
  // actually bundled AND linked on the branded pages that render it.
  await assertComponentCssDelivered(distDir);

  // 6c) markua-syntax-support WP10: the Markua verification gates — ordering
  // lock, identity-anchored figure round-trip, no-new-client-JS, per-variant
  // discriminators, icon-render, and the SC-005 coverage manifest (IC-06).
  await assertMarkuaArtifacts(distDir);

  // 6d) gherkin-in-any-page (ADR-0051): the in-page Gherkin demonstrator renders
  // its structured fences, keeps its raw fence as code, and links the CSS.
  await assertGherkinDemonstrator(distDir);
  await assertGherkinResults(distDir, publishDrafts);

  // 7) slide-decks WP04: published-deck build-artifact assertions (BA-2/3/6/7/9).
  // The published showcase deck renders OUT-OF-FRAME via the deck route yet stays a
  // normal enumerated collection entry, so it is present in every published-set
  // generator and absent from RSS; the WP01 draft deck is absent everywhere.
  const llmsText = await readTextOrFail(llmsAbs, 'llms.txt');
  const sitemapText = (
    await Promise.all(
      sitemaps.map((n) => readTextOrFail(path.join(distDir, n), `sitemap ${n}`)),
    )
  ).join('\n');
  const indexJson = JSON.stringify(index);

  // BA-2 — Route-uniqueness + flatten: exactly one HTML at /presentations/showcase-deck/,
  // and it is the reveal deck document (`.reveal > .slides`), NOT the Starlight
  // article shell. The transform's slides are TOP-LEVEL `.slides > section`
  // (multiple horizontals + a `##`+`###` stack that nests `section > section`),
  // never a single wrapper `<section>` that would collapse the deck into one
  // vertical stack (the WP04 DeckLayout flatten).
  const deckHtmlAbs = path.join(distDir, DECK_SLUG, 'index.html');
  await assertNonEmptyFile(deckHtmlAbs, `deck route (${DECK_SLUG}/index.html)`);
  const deckHtml = await readTextOrFail(deckHtmlAbs, `deck route (${DECK_SLUG})`);
  const revealIdx = deckHtml.search(/class="[^"]*\breveal\b[^"]*"/);
  const slidesIdx = deckHtml.search(/class="[^"]*\bslides\b[^"]*"/);
  if (revealIdx === -1 || slidesIdx === -1 || !(revealIdx < slidesIdx)) {
    fail(`deck route: ${DECK_SLUG}/index.html is not the reveal shell (.reveal > .slides missing or misordered) — BA-2`);
  }
  if (/sl-markdown-content/.test(deckHtml)) {
    fail(
      `deck route: ${DECK_SLUG}/index.html contains the Starlight article shell (sl-markdown-content) — ` +
        `the deck is not rendering out-of-frame (BA-2)`,
    );
  }
  const slidesInner = extractSlidesInner(deckHtml);
  if (slidesInner === null) {
    fail(`deck route: could not locate the .slides container in ${DECK_SLUG}/index.html (BA-2)`);
  }
  const topSections = countDirectChildSections(slidesInner);
  if (topSections < 2) {
    fail(
      `deck route: .slides has ${topSections} direct-child <section>(s) — the transform's slides are nested ` +
        `inside a single wrapper <section> instead of being TOP-LEVEL (reveal would collapse the deck into ` +
        `one vertical stack). DeckLayout must render <Content/> as the direct child of .slides (BA-2 flatten)`,
    );
  }
  if (!hasNestedSectionStack(slidesInner)) {
    fail(
      `deck route: no vertical stack (a top-level <section> containing nested <section>s) in ${DECK_SLUG} — ` +
        `the ###-stack did not render (BA-2)`,
    );
  }
  ok(
    `deck route: single reveal deck at ${DECK_ROUTE} with ${topSections} top-level slides (flattened) + a ` +
      `nested stack, not the Starlight shell (BA-2)`,
  );

  // BA-2b (#13 WP03) — the deck's diagram figures, mode-aware: build → static named
  // themed inline SVGs (the DeckLayout build-mode path bakes them like a doc page);
  // client → the pre-#13 `<pre class="mermaid">` reveal-rendered shape.
  assertDeckDiagramFigures(deckHtml, diagramMode);

  // BA-3 — URL parity via the deckSlug oracle (see the DECK_SLUG note). The
  // canonical route is `/${DECK_SLUG}/`; the deck's agent-index entry, its llms.txt
  // URL, and its emitted dist path must all agree, and the `presentations/` prefix
  // must not double.
  const refPage = index.pages.find(
    (p) =>
      p.section !== 'presentations' &&
      typeof p.url === 'string' &&
      typeof p.route === 'string' &&
      p.url.endsWith(p.route),
  );
  if (!refPage) {
    fail('deck URL parity: no non-deck reference page (url ending in route) to derive the site origin — BA-3');
  }
  const origin = refPage.url.slice(0, refPage.url.length - refPage.route.length);
  const expectedDeckUrl = `${origin}${DECK_ROUTE}`;
  const deckPage = index.pages.find((p) => p.slug === DECK_SLUG);
  if (!deckPage) {
    fail(`deck URL parity: the published deck (slug "${DECK_SLUG}") is absent from the agent index — it must stay enumerated (BA-3)`);
  }
  if (deckPage.route !== DECK_ROUTE) {
    fail(
      `deck URL parity: agent-index route is ${JSON.stringify(deckPage.route)}, expected ` +
        `${JSON.stringify(DECK_ROUTE)} — the deck slug already carries "presentations/", so a route built ` +
        `from the raw slug would DOUBLE the prefix (BA-3 prefix-doubling guard)`,
    );
  }
  if (deckPage.url !== expectedDeckUrl) {
    fail(
      `deck URL parity: agent-index url is ${JSON.stringify(deckPage.url)}, expected ` +
        `${JSON.stringify(expectedDeckUrl)} (absolute(site, ${DECK_ROUTE})) — BA-3`,
    );
  }
  if (!llmsText.includes(`(${expectedDeckUrl})`)) {
    fail(`deck URL parity: llms.txt does not list the deck at ${expectedDeckUrl} — the llms URL diverges from the agent API/route (BA-3)`);
  }
  const doubled = `/presentations${DECK_ROUTE}`; // /presentations/presentations/showcase-deck/
  if (llmsText.includes(doubled) || sitemapText.includes(doubled) || indexJson.includes(doubled)) {
    fail(`deck URL parity: the prefix-doubled path ${doubled} appears in a generator — deckRouteParams must strip the presentations/ prefix (BA-3)`);
  }
  ok(`deck URL parity: agent index + llms.txt + emitted route all resolve the deck to ${expectedDeckUrl} (one oracle, no prefix-doubling) (BA-3)`);

  // BA-6 — RSS exclusion: the published deck URL is absent from rss.xml (the RSS
  // route excludes kind: Presentation).
  if (rss.includes(DECK_SLUG)) {
    fail(`deck RSS exclusion: the published deck ${DECK_SLUG} appears in rss.xml — kind:Presentation must be excluded from the feed (BA-6)`);
  }
  ok(`deck RSS exclusion: ${DECK_SLUG} absent from rss.xml (BA-6)`);

  // BA-7 — Draft deck exclusion (build generators): the WP01 draft deck is absent
  // from sitemap, RSS, llms.txt, and the agent index; and it did NOT move the pins
  // (proven by the count assertions above passing at 18 with the draft deck in the
  // tree — it contributes 0). Its Pagefind-index absence is asserted in the chrome
  // gate below (the BA-7 Pagefind half).
  for (const [artifact, text] of [
    ['sitemap', sitemapText],
    ['rss.xml', rss],
    ['llms.txt', llmsText],
    ['agent index', indexJson],
  ]) {
    if (text.includes(DRAFT_DECK_SLUG)) {
      fail(`draft deck exclusion: the draft deck ${DRAFT_DECK_SLUG} appears in ${artifact} — a doc_status:draft deck must be absent from every published-set generator (BA-7)`);
    }
  }
  ok(`draft deck exclusion: ${DRAFT_DECK_SLUG} absent from sitemap/rss/llms/agent, and did not move the pins (BA-7)`);

  // BA-9 — Print asset/bundle check. reveal 6.0.1 has NO separate print/pdf.css
  // export; the print rules are folded into core reveal.css `@media print`, and the
  // print VIEW is activated at runtime by reveal-init.client on `?print-pdf`. So the
  // check is (a) an emitted _astro CSS asset carries the reveal core sentinel AND an
  // `@media print` block (the bundled print rules), and (b) an emitted reveal-init
  // JS chunk references `print-pdf` under the `view:'print'` branch. There is
  // deliberately NO distinct ?print-pdf HTML artifact (SSG emits one page).
  const astroDir = path.join(distDir, '_astro');
  let astroEntries;
  try {
    astroEntries = await readdir(astroDir);
  } catch (err) {
    fail(`print asset: could not read ${path.join('_astro')} (${err.code ?? err.message}) — BA-9`);
  }
  // The reveal CORE sheet is pinned by the core-UNIQUE viewport-hijack literal
  // `.reveal-viewport{color:#000` (the token-map sheet references `.reveal-viewport`
  // as a selector and even carries its own `@media print`, so a bare substring would
  // mis-identify it). The core sheet's `@media print` block is reveal 6's folded
  // print stylesheet — there is no separate print/pdf.css.
  const REVEAL_CORE_PRINT_SENTINEL = '.reveal-viewport{color:#000';
  let printSheet = null;
  for (const n of astroEntries.filter((f) => f.endsWith('.css'))) {
    const sheet = await readFile(path.join(astroDir, n), 'utf8');
    if (sheet.includes(REVEAL_CORE_PRINT_SENTINEL) && /@media\s+print/.test(sheet)) {
      printSheet = n;
      break;
    }
  }
  if (printSheet === null) {
    fail(
      `print asset: no emitted _astro/*.css carries reveal's core sheet ` +
        `(${JSON.stringify(REVEAL_CORE_PRINT_SENTINEL)}) WITH an @media print block — reveal 6 folds print ` +
        `into core reveal.css, so the bundled print rules must ship (BA-9/FR-013)`,
    );
  }
  let printChunk = null;
  for (const n of astroEntries.filter((f) => f.endsWith('.js') && f.includes('reveal-init'))) {
    const js = await readFile(path.join(astroDir, n), 'utf8');
    if (js.includes('print-pdf') && /view:\s*(["'`])print\1/.test(js)) {
      printChunk = n;
      break;
    }
  }
  if (printChunk === null) {
    fail(
      `print asset: no emitted reveal-init client chunk references \`print-pdf\` under the \`view:'print'\` ` +
        `branch — the ?print-pdf activation (FR-013) is not bundled (BA-9)`,
    );
  }
  ok(`print asset: reveal core sheet (${printSheet}) ships @media print, and ${printChunk} activates the print view on ?print-pdf (BA-9)`);

  // 8) Chrome + pagefind assertions (WP05-owned module + WP04 deck additions).
  // Fails non-zero on the first stubbed/missing chrome element, same contract.
  await assertChromeArtifacts(distDir);

  // 9) Specification layout (gherkin-authoring-aids WP06): the feature page's card.
  await assertSpecificationArtifacts(distDir);

  // 10) OpenAPI reference pages (openapi-reference-pages WP04): pages, names, version
  // links, raw documents and checksums, llms.txt, sitemap, search, no console, CSP.
  await assertOpenApiArtifacts(distDir);

  // 11) The paged hub listing (#342): the demonstrator's listing pages on every surface.
  await assertPagedHub(distDir);
  // 12) Sub-processor catalog (ADR-0086): the example's fictional
  // `docs/_meta/subprocessors.yaml` (three records: current, announced, past)
  // publishes the agent document and the change feed, and the index links both.
  const subApiAbs = path.join(distDir, 'api', 'subprocessors.json');
  await assertNonEmptyFile(subApiAbs, 'api/subprocessors.json');
  let subDoc;
  try {
    subDoc = JSON.parse(await readTextOrFail(subApiAbs, 'api/subprocessors.json'));
  } catch (err) {
    fail(`api/subprocessors.json: not valid JSON (${err.message})`);
  }
  const subIds = (subDoc.records ?? []).map((r) => r.id).join(', ');
  if (subDoc.count !== 3 || subIds !== 'northwind-hosting, fabrikam-mail, contoso-analytics') {
    fail(`api/subprocessors.json: expected the 3 example records in file order, got count ${subDoc.count}: ${subIds}`);
  }
  const subChanges = (subDoc.changes ?? []).map((c) => `${c.date} ${c.kind} ${c.id}`);
  const expectedChanges = [
    '2027-06-01 added fabrikam-mail',
    '2025-09-30 removed contoso-analytics',
    '2024-03-01 added northwind-hosting',
    '2023-01-10 added contoso-analytics',
  ];
  if (subChanges.join('|') !== expectedChanges.join('|')) {
    fail(`api/subprocessors.json: changes are ${JSON.stringify(subChanges)}, expected ${JSON.stringify(expectedChanges)}`);
  }
  ok('api/subprocessors.json: 3 records in file order and 4 changes, newest (announced) first');

  const subFeedAbs = path.join(distDir, 'subprocessors.xml');
  await assertNonEmptyFile(subFeedAbs, 'subprocessors.xml');
  const subFeed = await readTextOrFail(subFeedAbs, 'subprocessors.xml');
  try {
    assertWellFormedXml(subFeed);
  } catch (err) {
    fail(`subprocessors.xml: not well-formed XML (${err.message})`);
  }
  const subItems = subFeed.match(/<item>/g)?.length ?? 0;
  if (subItems !== 4) fail(`subprocessors.xml: expected 4 <item>s (one per change), found ${subItems}`);
  for (const title of ['Added: Fabrikam Mail', 'Removed: Contoso Analytics']) {
    if (!subFeed.includes(`<title>${title}</title>`)) fail(`subprocessors.xml: no item titled "${title}"`);
  }
  if (subFeed.includes('lastBuildDate')) {
    fail('subprocessors.xml: carries a lastBuildDate; the feed must not read the build clock (ADR-0086, NFR-001)');
  }
  ok('subprocessors.xml: well-formed, 4 items with added and removed titles, no build date');

  let subIndexLinks;
  try {
    subIndexLinks = JSON.parse(await readTextOrFail(path.join(distDir, 'api', 'index.json'), 'api/index.json'))._links ?? {};
  } catch (err) {
    fail(`api/index.json: not valid JSON (${err.message})`);
  }
  for (const [key, expected] of [
    ['subprocessors', 'https://spec-kitty.github.io/doc-kitty/api/subprocessors.json'],
    ['subprocessorFeed', 'https://spec-kitty.github.io/doc-kitty/subprocessors.xml'],
  ]) {
    const href = subIndexLinks[key]?.href;
    if (href !== expected) {
      fail(`api/index.json: _links.${key}.href is ${JSON.stringify(href)}, expected the absolute, base-aware ${expected}`);
    }
  }
  ok('api/index.json: links the sub-processor document and feed under the site base');

  process.stdout.write(`assert:artifacts: PASS — all build artifacts present and valid in ${distDir}\n`);
}

/**
 * The CSP hash of the pagination's inline `<style>` (#342): what a strict
 * `style-src` must allow on a site with a paged hub. Pinned so a style change
 * that moves it is a deliberate, documented change (docs/guides/paged-hub-listing.md).
 */
const PAGINATION_STYLE_HASH = 'sha256-dlpk7sxv9SQrYU5m52WcuINGV5NwRI/Y3N3Ida3KAhE=';

/**
 * The paged hub listing on the built example (#342, WP06): guides/paged-hub/ (seven
 * pages, page size 2) builds listing pages 2..4 and no other; each is
 * self-canonical with its pagination; the sitemap, the agent index and llms.txt
 * list each once; the pagination's inline style hashes to the documented value.
 */
async function assertPagedHub(distDir) {
  const hub = 'guides/paged-hub';
  const pages = [2, 3, 4];
  for (const n of pages) {
    const html = await readTextOrFail(path.join(distDir, hub, 'page', String(n), 'index.html'), `${hub}/page/${n}`);
    if (!new RegExp(`<link rel="canonical" href="[^"]*/${hub}/page/${n}/"`).test(html)) fail(`paged hub: ${hub}/page/${n} is not self-canonical`);
    if (!html.includes('<nav class="dk-hub-pagination" aria-label="Pagination">')) fail(`paged hub: ${hub}/page/${n} has no labelled pagination`);
    if (!html.includes(`<span class="dk-hub-pagination__current" aria-current="page"><span class="sr-only">Page </span>${n}</span>`)) {
      fail(`paged hub: ${hub}/page/${n} does not mark page ${n} current`);
    }
  }
  for (const missing of ['page/1', 'page/5']) {
    if (existsSync(path.join(distDir, hub, missing, 'index.html'))) fail(`paged hub: ${hub}/${missing} must not be built`);
  }
  const sitemaps = readdirSync(distDir).filter((name) => /^sitemap-\d+\.xml$/.test(name));
  const locs = sitemaps.flatMap((name) => [...readFileSync(path.join(distDir, name), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  for (const n of pages) {
    const count = locs.filter((loc) => loc.endsWith(`/${hub}/page/${n}/`)).length;
    if (count !== 1) fail(`paged hub: the sitemap lists ${hub}/page/${n}/ ${count} times, not once`);
  }
  const index = JSON.parse(await readTextOrFail(path.join(distDir, 'api', 'index.json'), 'api/index.json'));
  const listing = index.pages.filter((record) => record.kind === 'Listing');
  const slugs = listing.map((record) => record.slug);
  if (JSON.stringify(slugs) !== JSON.stringify(pages.map((n) => `${hub}/page/${n}`)) || listing.some((r) => r.listing_of !== hub)) {
    fail(`paged hub: the agent index lists ${JSON.stringify(slugs)} as Listing records, not ${hub}/page/2..4`);
  }
  const llms = await readTextOrFail(path.join(distDir, 'llms.txt'), 'llms.txt');
  for (const n of pages) {
    const lines = llms.split('\n').filter((line) => line.includes(`/${hub}/page/${n}/)`));
    if (lines.length !== 1) fail(`paged hub: llms.txt lists ${hub}/page/${n}/ ${lines.length} times, not once`);
  }
  const html = await readTextOrFail(path.join(distDir, hub, 'page', '2', 'index.html'), `${hub}/page/2`);
  const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].filter((m) => m[1].includes('.dk-hub-pagination'));
  const hashes = styles.map((m) => `sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}`);
  if (hashes.length !== 1 || hashes[0] !== PAGINATION_STYLE_HASH) {
    fail(`paged hub: the pagination's inline style hashes to ${JSON.stringify(hashes)}, not the documented ${PAGINATION_STYLE_HASH}`);
  }
  ok(`paged hub: ${hub} builds listing pages 2..4, each once in the sitemap, agent index and llms.txt; style ${PAGINATION_STYLE_HASH}`);
}

main().catch((err) => {
  fail(`unexpected error — ${err.stack ?? err.message ?? String(err)}`);
});
