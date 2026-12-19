// Enumerated coverage surface for the accessibility lane (WP09 T040).
//
// These are NAMED CONSTANTS, not "a representative page": adding or removing a route
// is a visible diff in this file, so the coverage set is auditable. Routes are
// absolute and carry the site base (`/doc-kitty/example`, from example/astro.config.mjs) so
// they resolve exactly as GitHub Pages serves them.
export const BASE = '/doc-kitty/example';
// The chrome fixture dists (src/tests/fixtures/chrome) keep the base `/doc-kitty`:
// they are test sites, not the deployed example, and their golden captures carry
// it. playwright.config.ts serves them there (DK_A11Y_BASE).
export const FIXTURE_BASE = '/doc-kitty';

// Draft pages (sidebar-frame-header-carrier WP05; two lanes since
// layout-guards-decisions WP08): none of the routes below is a draft, so every
// one exists whatever DK_PUBLISH_DRAFTS says. The lane serves BOTH builds:
//   - `light` and `dark` serve `example/dist`, built with DK_PUBLISH_DRAFTS=on
//     (ci.yml's build-example job; also the default), so every sidebar lists the
//     example's draft pages. Every spec runs here.
//   - `published-light` and `published-dark` serve `example/dist-nodrafts`, built
//     with DK_PUBLISH_DRAFTS=off: the sidebar readers see. Only the sidebar specs
//     run here (`PUBLISHED_SPECS` below), and of axe only `PUBLISHED_AXE_PAGES`:
//     layout-geometry, target-size and sidebar-membership in `published-light`,
//     visual and axe in both. The FR-022 reveal on this build is covered by
//     layout-geometry's FR-022 describe (sidebar-reveal stays drafts-on only).
// Each server refuses to start on a dist of the wrong draft mode (serve-dist.mjs
// exits 1), so a project cannot measure the wrong dist. A draft route added here
// exists only in the drafts-on build; keep it out of the published lane.

export const ROUTES = {
  // Brand home — the visual-regression baseline target (T041).
  home: `${BASE}/`,
  // Persona page — the relocated, published persona (Marzipan the Mapmaker) at
  // its design-of-record location under context/audience/ (ADR-0020).
  persona: `${BASE}/context/audience/example-persona/`,
  // Hub page — the WP04 Hub layout.
  hub: `${BASE}/context/`,
  // Prose page — a standard Default-layout content page.
  prose: `${BASE}/guides/getting-started/`,
  // Blocks demonstrator — the WP06 page that renders ALL THREE content blocks
  // (audience + related + external-references) so axe scans a wired block page
  // (post-spec R1). Without this route the block renderers were exercised by zero
  // pages, making WP04's "blocks clear the a11y lane" vacuous.
  blocks: `${BASE}/architecture/blocks-demonstrator/`,
  // Diagram demonstrator — the mission M5 page (WP04) that renders TWO diagrams: a
  // fully-annotated flowchart and a description-only sequence. Both fences carry
  // `%%` metadata, so both render to a themed `<figure class="dk-diagram">` whose
  // `<svg>` gains `aria-labelledby` (see the render-gate note on `AxePage`).
  diagram: `${BASE}/architecture/diagram-demonstrator/`,
  // PlantUML demonstrator — the #13 WP02 build-only page (a ```plantuml fence with
  // `'`-comment metadata). In BUILD mode it renders a themed, named static SVG
  // figure against the self-hosted server (never plantuml.com); in CLIENT mode
  // PlantUML has no renderer, so the fence stays a plain code block (no figure).
  // The diagram e2e's build branch asserts the named figure here (DX-2/DX-5).
  plantuml: `${BASE}/architecture/plantuml-demonstrator/`,
  // Glossary demonstrator — the CONTEXT-FREE page (WP09 T033). It declares NO
  // `glossary_context`, so it carries BOTH a plain auto-link (`cargo`, single
  // context) AND a `:term`-only forced link (`policy` → the hr context) that a
  // context-free page could not have produced by resolution — the two halves the
  // non-vacuity guard distinguishes (an unresolved `policy` would otherwise be
  // plain). It also renders the "On this page" glossary sub-list and mounts the
  // hover-preview island, so the axe scan, the 1.4.13 spec, the footprint twin,
  // and the JS-off check all key on this one route.
  glossaryDemo: `${BASE}/glossary-demo/cargo-and-collisions/`,
  // Slide deck — the published showcase reveal.js deck (WP05, AX-1/AX-2). This is
  // the OUT-OF-FRAME deck route (ADR-0021/0022): a COMPLETE standalone HTML
  // document, NOT the Starlight article shell — `main.reveal > .slides > section`,
  // a labelled `<nav>` of real `<button>`s, and NO header/sidebar/footer chrome.
  // Its axe coverage therefore rides the `deck` shell below, whose non-vacuity
  // guard asserts the deck's OWN surfaces (the Starlight chrome roots do not exist
  // here) — adding it to AXE_PAGES is exactly what finally scans it.
  deck: `${BASE}/presentations/showcase-deck/`,
  // Diagram-free PUBLISHED deck (WP05 T022 / NFR-002 / C7). The showcase deck
  // proves diagrams RENDER; this deck proves the opposite footprint half — a deck
  // with NO `mermaid` fence must resolve ZERO Mermaid runtime chunks on its route
  // (the render owner's `if (!nodes.length) return;` short-circuits BEFORE
  // `import('mermaid')`). It is the ONLY observable NFR-002 proof at deck level:
  // FP-1's control route covers doc pages only, and citing the production guard is
  // circular. Deliberately NOT added to AXE_PAGES and given NO `renderWait` — it
  // has no diagram to gate on and a render-gate would hang forever.
  deckNoDiagram: `${BASE}/presentations/roadmap-deck/`,
  // Markua showcase — the WP10 verification corpus (markua-syntax-support). One
  // page exercising every coverage-matrix construct: the ten callout classes ×
  // three input forms, asides (incl. a live nested `{aside}`), figures, crosslink
  // ids, and icons. Scanned in BOTH modes; its guardRoots pin construct-specific
  // selectors a Markua-free page cannot satisfy.
  markuaShowcase: `${BASE}/guides/markua-showcase/`,
  // Markua-capable deck — the markua-decks mission fixture (#47, WP04). The
  // OUT-OF-FRAME deck route (same shell as `deck`/`deckNoDiagram` above), NOT
  // the in-frame `markuaShowcase`/`markuaMalformed` pages: this proves the four
  // content passes (`markuaNormalise`/`markuaAttributes`/`markuaCallouts`/
  // `markuaFigure`) now render their constructs ON A SLIDE, composed with
  // `deckSplit` without swallowing a `##`/`###` boundary. Exercises a `W>`
  // caution aside, an `{aside}…{/aside}` wrapper, a `{#id}` attribute line
  // adjacent to a `###`, and a body figure distinct from the title-slide hero.
  markuaDeck: `${BASE}/presentations/markua-deck/`,
  // Markua graceful-degradation page — the deliberately-malformed fixture
  // (unknown icon / unbalanced wrapper / unsupported attr). Scanned for a11y so
  // the degraded output (icon-less tip, literal `{aside}`, ignored `{fullbleed:}`)
  // clears WCAG too.
  markuaMalformed: `${BASE}/guides/markua-malformed/`,
  // GitHub alerts (#250, ADR-0068): the five `> [!TYPE]` alerts rendered as native
  // asides, plus the blockquotes that must stay blockquotes. Scanned in BOTH modes.
  githubAlerts: `${BASE}/guides/github-alerts/`,
  // Sidebar child cap (#341): a five-page hub with `sidebar_child_cap: 3`. Its
  // sidebar group is the overview link plus one "5 pages" entry, current on a child.
  cappedHub: `${BASE}/guides/capped-hub/`,
  cappedHubChild: `${BASE}/guides/capped-hub/where-the-cap-is-set/`,
  // Paged hub listing (#342): seven pages, cap 3, page size 2, so the hub lists two
  // and listing pages 2..4 follow, each with a "Pagination" landmark.
  pagedHub: `${BASE}/guides/paged-hub/`,
  pagedHubPage: `${BASE}/guides/paged-hub/page/2/`,
  // Ars Rhetorica showcase — the rhetoric hub (WP02/T003), the Hub-layout landing
  // for the ported corpus. Scanned in BOTH modes as a real long-form content hub.
  rhetoricHub: `${BASE}/rhetoric/`,
  // Ars Rhetorica showcase — Book I, chapter 1 (WP04/T012). The representative
  // long-form prose page carrying the full footnote apparatus (`[^^…]` →
  // `class="footnotes"` back-references) AND a `{blurb}` callout (→ `dk-callout`),
  // so the axe scan covers the corpus's densest reader-facing surface in both
  // colour modes (SC-005 / the a11y half of the showcase acceptance).
  rhetoricChapter: `${BASE}/rhetoric/book-one/chapter-01/`,
  // Behaviour spec — a GENERATED Gherkin feature page (gherkin-feature-pages WP08,
  // ADR-0046), codegen'd from example/features/shipping/book-consignment.feature.
  // The densest generated shape: rule-level H2s, scenario H3s, step lists with
  // auto-linked glossary terms, a nested DocString, a step DataTable, a tagged
  // Examples table, plus the audience + related blocks from its `@dk:` tags.
  behaviourFeature: `${BASE}/behaviour/shipping/book-consignment/`,
  // Behaviour spec, DRAFT (gherkin-authoring-aids WP06, FR-018): the generated
  // page for the `@wip` feature example/features/shipping/track-consignment.feature
  // (`doc_status: draft`). It carries both WP05's draft notice and the
  // Specification layout's header card, so the axe and geometry lanes cover the
  // draft shape too. Present only in a drafts-on build (`pnpm build:a11y`).
  behaviourDraftFeature: `${BASE}/behaviour/shipping/track-consignment/`,
  // In-page Gherkin demonstrator (gherkin-in-any-page, ADR-0051) — an ordinary
  // guide whose ```gherkin fences render as `.dk-gherkin` blocks: a whole
  // feature, a steps-only fragment, a Rule/Background/Outline/Examples feature
  // with a data table and a doc string, one fence inside a `:::note` (its
  // headings become `p[role=heading]`), and a `gherkin raw` fence that stays
  // code. Structure is asserted by gherkin.spec.ts; axe scans it below.
  scenariosInPages: `${BASE}/guides/scenarios-in-pages/`,
  // OpenAPI reference pages (mission openapi-reference-pages, WP03), rendered at
  // build time from example/openapi/*.yaml: `v1` released, `main` unreleased. The
  // overview, and one operation page with a request body and a component schema.
  // Structure and chrome are asserted by openapi.spec.ts; axe scans them below.
  openApiV1: `${BASE}/reference/api/v1/`,
  openApiMain: `${BASE}/reference/api/main/`,
  openApiOperation: `${BASE}/reference/api/v1/operations/createparcel/`,
} as const;

// ---------------------------------------------------------------------------
// axe coverage entries carry a `shell` discriminant so the ONE axe lane can scan
// two structurally different page kinds without a silent, chrome-guard-vacuous
// pass:
//   • 'starlight' — the in-frame Starlight article pages. Colour mode resolves
//     through Starlight's `localStorage['starlight-theme']` + `data-theme`
//     resolver (see mode.ts `gotoInMode`); the non-vacuity guard asserts the
//     header/main/sidebar/footer chrome really rendered.
//   • 'deck'      — the out-of-frame reveal deck. It has NO Starlight resolver
//     and NO `prefers-color-scheme` fallback (its `--dk-*` dark tokens live only
//     under `:root[data-theme='dark']`, theme.css), so dark is driven by setting
//     that same `data-theme` attribute directly (mode.ts `gotoDeckInMode`); the
//     guard asserts the deck's own surfaces (`main.reveal`, `.slides`, a rendered
//     `<section>`, and the labelled nav buttons) instead of the absent chrome.
// `guardRoots` is the per-shell non-vacuity set: each selector must exist before
// axe analyzes, so a mismatched selector / un-rendered region fails loudly rather
// than reporting a clean zero against a page axe never really scanned.
export type AxeShell = 'starlight' | 'deck';

export interface AxePage {
  name: string;
  path: string;
  shell: AxeShell;
  guardRoots: readonly string[];
  // Render-gate (WP06 DX-1). A diagram renders CLIENT-SIDE, so on a diagram route
  // axe must first WAIT for that render before scanning — otherwise it scores the
  // bare `<pre>` and passes vacuously. `renderWait` is a locator awaited
  // UNCONDITIONALLY in axe.spec.ts (never "if a figure exists, wait" — a gate that
  // fires only when the element is already present can never fail). It is matched
  // against `expect(...).toHaveCount(renderCount)`, so the gate is COUNT-AWARE: the
  // demonstrator renders TWO diagrams, and a bare `.toBeVisible()`/`.first()` would
  // strict-throw or gate only one. Metadata-eligibility: the gate locator
  // `figure.dk-diagram svg[aria-labelledby]` ONLY appears when the fence carried
  // `%%` metadata (the remark pass injects `accTitle`, and Mermaid sets
  // `aria-labelledby` only when an accTitle is present). A scanned diagram route
  // MUST therefore carry metadata on every fence — a bare fence would render an
  // `aria-labelledby`-less `<svg>` and hang the count gate.
  renderWait?: string;
  // The EXACT number of gated diagrams the route renders (the `renderWait` count).
  renderCount?: number;
}

// Starlight chrome roots (unchanged coverage): header + main + sidebar + footer,
// everywhere the `--dk-*→--sl-*` bridge tokens apply (F2 fix widened this past
// header + main). The TOC is intentionally NOT guarded — Starlight omits it on
// heading-less pages, so requiring it would be flaky; axe still covers it wherever
// it renders.
export const CHROME_ROOT = 'header.header';
export const CONTENT_ROOT = 'main';
export const SIDEBAR_ROOT = 'nav.sidebar';
export const FOOTER_ROOT = 'footer';
const STARLIGHT_GUARD_ROOTS = [
  CHROME_ROOT,
  CONTENT_ROOT,
  SIDEBAR_ROOT,
  FOOTER_ROOT,
] as const;

// Deck surfaces (the deck's real, rendered structure — see DeckLayout.astro): the
// labelled `main.reveal` region, the `.slides` container, at least one rendered
// slide `<section>` (the transform's output), and the labelled nav `<button>`s.
export const DECK_MAIN_ROOT = 'main.reveal';
export const DECK_SLIDES_ROOT = '.reveal .slides';
export const DECK_SECTION_ROOT = '.reveal .slides section';
export const DECK_NAV_BUTTON_ROOT = 'nav.dk-deck-controls button';
const DECK_GUARD_ROOTS = [
  DECK_MAIN_ROOT,
  DECK_SLIDES_ROOT,
  DECK_SECTION_ROOT,
  DECK_NAV_BUTTON_ROOT,
] as const;

// The rendered-diagram non-vacuity root (WP06 F3): the client render's output — a
// `<figure class="dk-diagram">` whose `<svg>` carries `aria-labelledby`. Added to a
// diagram route's `guardRoots` so the scan's own non-vacuity contract covers a
// RENDERED diagram, not just the page chrome. `guardRoots` uses instantaneous
// `.count()` with NO auto-wait, so this must be evaluated AFTER the `renderWait`
// gate (axe.spec.ts orders the gate first) or it would read zero before the render.
export const DIAGRAM_SVG_ROOT = 'figure.dk-diagram svg[aria-labelledby]';
const STARLIGHT_DIAGRAM_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  DIAGRAM_SVG_ROOT,
] as const;

// The deck's diagram-slide axe entry (below, Renata's finding) additionally
// guards the rendered diagram `<svg>` root, on top of the plain deck surfaces —
// so that scan's own non-vacuity contract covers a RENDERED deck diagram, not
// just the deck chrome.
const DECK_DIAGRAM_SLIDE_GUARD_ROOTS = [...DECK_GUARD_ROOTS, DIAGRAM_SVG_ROOT] as const;

// Glossary non-vacuity (WP09 T033 / R-1, FR-014 — the M5 vacuous-green lesson).
// A `:term` link is BYTE-IDENTICAL to an auto-link, so a bare `a[data-glossary-term]`
// count proves NEITHER half distinctly (a pure auto-link page would satisfy it
// vacuously). So the glossary route's guardRoots pin TWO selectors a link-free (or
// `:term`-less) page cannot satisfy, evaluated by axe.spec's `.count()` gate BEFORE
// the scan:
//   1. an AUTO-LINK discriminator — `cargo` is a single-context term, so an
//      `a[data-glossary-term="cargo"]` can ONLY have come from the auto-linker; and
//   2. a `:term`-ONLY discriminator — the scanned page's own `glossary_context` is
//      NOT `hr`, so an `a[data-glossary-context="hr"]` pointing at `/glossary/hr/#policy`
//      can ONLY have come from an explicit `:term[policy]{context=hr}` (an unresolved
//      `policy` collision would be plain text). A link-free page FAILS the gate.
export const GLOSSARY_AUTOLINK_ROOT = 'a[data-glossary-term="cargo"]';
export const GLOSSARY_TERM_ROOT =
  'a[data-glossary-context="hr"][href*="/glossary/hr/#policy"]';
const STARLIGHT_GLOSSARY_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  GLOSSARY_AUTOLINK_ROOT,
  GLOSSARY_TERM_ROOT,
] as const;

// Markua non-vacuity (WP10 — the M5/glossary vacuous-green lesson). A Markua-free
// page renders NONE of these, so a construct-free / preset-off regression makes
// the `.count()` gate fail RED instead of reporting a clean zero. Three DISTINCT
// render paths are pinned so a single broken path is caught, not masked:
//   1. the NATIVE mapped path — a `T>` yields `starlight-aside--tip` ONLY when the
//      markua plugins run before Starlight's remarkAsides (the ordering lock);
//   2. the THEME-hast path — a `D>` yields `dk-callout--discussion` (proves the
//      theme emitter, not a vacuous aside);
//   3. the FIGURE path — `figure.dk-figure` (proves the image→figure rehype ran).
export const MARKUA_ASIDE_TIP_ROOT = 'aside.starlight-aside--tip';
export const MARKUA_THEME_DISCUSSION_ROOT = 'aside.dk-callout--discussion';
export const MARKUA_FIGURE_ROOT = 'figure.dk-figure';
const STARLIGHT_MARKUA_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  MARKUA_ASIDE_TIP_ROOT,
  MARKUA_THEME_DISCUSSION_ROOT,
  MARKUA_FIGURE_ROOT,
] as const;
// The malformed page has no native tip (its tip carries an unknown icon → theme
// `dk-callout--tip`) and a `dk-figure`; pin those two so its scan is non-vacuous.
export const MARKUA_MALFORMED_TIP_ROOT = 'aside.dk-callout--tip';
// GitHub alerts (#250): the CAUTION alert renders as a danger aside titled
// "Caution" — only the alert transform produces that pairing, so a page whose
// alerts fell back to blockquotes cannot satisfy the guard.
export const GITHUB_ALERT_DANGER_ROOT = 'aside.starlight-aside--danger[aria-label="Caution"]';
const STARLIGHT_GITHUB_ALERTS_GUARD_ROOTS = [...STARLIGHT_GUARD_ROOTS, GITHUB_ALERT_DANGER_ROOT] as const;

const STARLIGHT_MARKUA_MALFORMED_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  MARKUA_MALFORMED_TIP_ROOT,
  MARKUA_FIGURE_ROOT,
] as const;

// Markua-capable DECK non-vacuity (#47, WP04). On a deck every mapped callout
// name (including `caution`, the `W>` fold target) is FORCED through the theme
// hast (`forceTheme`, markua-callouts.internal.ts) rather than the native
// Starlight aside — DeckLayout links no `starlight-aside` CSS — so the deck's
// own construct roots are theme classes, not the Starlight-mapped root the
// in-frame Markua pages pin above.
export const MARKUA_DECK_CAUTION_ROOT = 'aside.dk-callout--caution';
export const MARKUA_DECK_ASIDE_ROOT = 'aside.dk-callout--aside';
const DECK_MARKUA_GUARD_ROOTS = [
  ...DECK_GUARD_ROOTS,
  MARKUA_DECK_CAUTION_ROOT,
  MARKUA_DECK_ASIDE_ROOT,
  MARKUA_FIGURE_ROOT,
] as const;

// Behaviour-spec non-vacuity (gherkin-feature-pages WP08): the generated page's
// own surfaces — a glossary auto-link inside step prose, a rendered table (step
// DataTable / Examples), and a code block (the DocString).
export const BEHAVIOUR_STEP_GLOSSARY_ROOT = 'main li a[data-glossary-term="cargo"]';
export const BEHAVIOUR_TABLE_ROOT = 'main table';
export const BEHAVIOUR_DOCSTRING_ROOT = 'main pre';
// The Specification layout's header card (gherkin-authoring-aids WP06, FR-014):
// only `kind: Specification` pages render it, so a page that fell back to
// Default (or lost the layout registration) fails the gate.
export const SPEC_CARD_ROOT = 'main section.dk-spec-card';
// WP05's draft notice (FR-016): only a draft page renders it.
export const DRAFT_NOTICE_ROOT = 'main p.dk-draft-notice';
const STARLIGHT_BEHAVIOUR_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  BEHAVIOUR_STEP_GLOSSARY_ROOT,
  BEHAVIOUR_TABLE_ROOT,
  BEHAVIOUR_DOCSTRING_ROOT,
  SPEC_CARD_ROOT,
] as const;
// The draft feature page: the notice and the card, so the scan cannot pass on a
// page without the draft notice (or on the active feature page by mistake).
const STARLIGHT_BEHAVIOUR_DRAFT_GUARD_ROOTS = [
  ...STARLIGHT_GUARD_ROOTS,
  DRAFT_NOTICE_ROOT,
  SPEC_CARD_ROOT,
] as const;

// In-page Gherkin non-vacuity (gherkin-in-any-page, ADR-0051): a rendered step
// list item. Only the fence stage emits `.dk-gherkin ul li`; a page whose fences
// fell back to code blocks (preset off, stage dropped) renders `<pre>` instead
// and fails the gate before axe could report a clean zero.
export const GHERKIN_STEP_ROOT = 'main .dk-gherkin ul li';
const STARLIGHT_GHERKIN_GUARD_ROOTS = [...STARLIGHT_GUARD_ROOTS, GHERKIN_STEP_ROOT] as const;

// OpenAPI reference-page non-vacuity (mission openapi-reference-pages, WP03): the
// version nav `PageTitle` renders only on a reference page, and an operation page
// carries the renderer's method badge, so a page that fell back to plain content or
// lost the chrome fails the gate before axe could report a clean zero.
export const OPENAPI_NAV_ROOT = 'main .dk-openapi-nav';
export const OPENAPI_METHOD_ROOT = 'main .sl-openapi-operation-method-badge';
const STARLIGHT_OPENAPI_GUARD_ROOTS = [...STARLIGHT_GUARD_ROOTS, OPENAPI_NAV_ROOT] as const;
const STARLIGHT_OPENAPI_OPERATION_GUARD_ROOTS = [
  ...STARLIGHT_OPENAPI_GUARD_ROOTS,
  OPENAPI_METHOD_ROOT,
] as const;

// The axe coverage set: the four in-frame Starlight surfaces + the diagram
// demonstrator (WP06 T020) + the out-of-frame showcase deck, each run in BOTH
// colour modes. The diagram routes (demonstrator + deck) carry a `renderWait` gate
// (awaited before axe scans) and a `guardRoots` extended with the rendered `<svg>`.
export const AXE_PAGES: ReadonlyArray<AxePage> = [
  { name: 'Persona (/context/audience/example-persona/)', path: ROUTES.persona, shell: 'starlight', guardRoots: STARLIGHT_GUARD_ROOTS },
  { name: 'Hub (/context/)', path: ROUTES.hub, shell: 'starlight', guardRoots: STARLIGHT_GUARD_ROOTS },
  { name: 'Prose (/guides/getting-started/)', path: ROUTES.prose, shell: 'starlight', guardRoots: STARLIGHT_GUARD_ROOTS },
  { name: 'Blocks demonstrator (/architecture/blocks-demonstrator/)', path: ROUTES.blocks, shell: 'starlight', guardRoots: STARLIGHT_GUARD_ROOTS },
  // WP06 T020 — the demonstrator renders TWO metadata-carrying diagrams, so the
  // gate waits for count 2 before axe scans (both modes).
  {
    name: 'Diagram demonstrator (/architecture/diagram-demonstrator/)',
    path: ROUTES.diagram,
    shell: 'starlight',
    guardRoots: STARLIGHT_DIAGRAM_GUARD_ROOTS,
    renderWait: DIAGRAM_SVG_ROOT,
    renderCount: 2,
  },
  // WP09 T033 — the context-free glossary demonstrator, scanned in BOTH modes.
  // No `renderWait`: glossary links are build-time SSR (not a client render), so
  // the two non-vacuity guardRoots are present the moment the page serves and are
  // checked by the `.count()` gate directly. A link-free page fails that gate.
  {
    name: 'Glossary demonstrator (/glossary-demo/cargo-and-collisions/)',
    path: ROUTES.glossaryDemo,
    shell: 'starlight',
    guardRoots: STARLIGHT_GLOSSARY_GUARD_ROOTS,
  },
  // WP06 T020 — the showcase deck was ALREADY scanned here. WP02 (deck-layout-
  // polish) reshaped the title slide to a plain h1 + hero image so it carries
  // NO diagram: the first `## Out-of-frame deck pipeline` diagram moved to
  // slide 2. Deck diagrams render LAZILY on `slidechanged` (INV-SCOPE,
  // diagram-render.client) — a diagram on a not-yet-visited slide is simply
  // not in the DOM — so the view axe actually scans here (the load-time title
  // slide) now renders ZERO diagrams. A `renderWait`/`renderCount` gate would
  // therefore either read 0 (vacuous) or HANG waiting for a load-time `<svg>`
  // that never appears. So this entry drops both: `guardRoots` uses the plain
  // `DECK_GUARD_ROOTS` (no rendered-svg root — there is nothing to guard for
  // at load), and there is no render-gate at all. The per-slide diagram
  // render + accessible-name/geometry/theme-token coverage for ALL THREE deck
  // diagrams (slide 2, slide 3, and the inner-stack leaf) is owned by
  // diagram.spec.ts, which navigates the live deck before asserting — not
  // here.
  {
    name: 'Deck (/presentations/showcase-deck/)',
    path: ROUTES.deck,
    shell: 'deck',
    guardRoots: DECK_GUARD_ROOTS,
  },
  // Renata's pre-PR finding (deck-layout-polish squad): the bare-deck entry
  // above deliberately drops the render-gate (see its comment) because the
  // load-time title slide renders zero diagrams — but that means the axe lane
  // no longer covers a RENDERED deck diagram's enhanced DOM at all. This
  // SECOND deck entry deep-links to `#/1` (the 'Out-of-frame deck pipeline'
  // slide, the first slide carrying a diagram) so `gotoDeckInMode` lands there
  // on load — reveal's `hash:true` config reads the URL hash at `initialize()`,
  // so the deck opens directly on that slide (verified: the diagram's `<svg
  // aria-labelledby>` is already in the DOM immediately after `.reveal.ready`,
  // no `slidechanged` navigation needed) — and the render-gate below waits for
  // it before axe scans. `guardRoots` extends the plain deck surfaces with the
  // rendered-svg root so the scan is non-vacuous for the diagram too.
  {
    name: 'Deck — diagram slide (#/1)',
    path: `${ROUTES.deck}#/1`,
    shell: 'deck',
    guardRoots: DECK_DIAGRAM_SLIDE_GUARD_ROOTS,
    renderWait: DIAGRAM_SVG_ROOT,
    renderCount: 1,
  },
  // WP10 (markua) — the showcase corpus, scanned in BOTH modes. No `renderWait`:
  // asides/callouts/figures/ids are build-time SSR (not a client render), so the
  // three non-vacuity guardRoots (native tip, theme discussion, figure) are
  // present the moment the page serves and are checked by the `.count()` gate. A
  // Markua-free (or preset-off-regressed) page fails that gate.
  {
    name: 'Markua showcase (/guides/markua-showcase/)',
    path: ROUTES.markuaShowcase,
    shell: 'starlight',
    guardRoots: STARLIGHT_MARKUA_GUARD_ROOTS,
  },
  // WP10 (markua) — the graceful-degradation page: the degraded output (icon-less
  // theme tip + a `dk-figure`) must clear WCAG too. Guarded on those two surfaces.
  {
    name: 'Markua graceful degradation (/guides/markua-malformed/)',
    path: ROUTES.markuaMalformed,
    shell: 'starlight',
    guardRoots: STARLIGHT_MARKUA_MALFORMED_GUARD_ROOTS,
  },
  // #250 — the GitHub alert fixture: five native asides and three plain
  // blockquotes must clear WCAG in both colour modes.
  {
    name: 'GitHub alerts (/guides/github-alerts/)',
    path: ROUTES.githubAlerts,
    shell: 'starlight',
    guardRoots: STARLIGHT_GITHUB_ALERTS_GUARD_ROOTS,
  },
  // #341 — the capped hub and one of its pages: the capped group (overview link and
  // "5 pages" entry, current on the child) must clear WCAG in both colour modes.
  {
    name: 'Capped hub (/guides/capped-hub/)',
    path: ROUTES.cappedHub,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  {
    name: 'Capped hub child (/guides/capped-hub/where-the-cap-is-set/)',
    path: ROUTES.cappedHubChild,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  // Paged hub listing (#342): the hub's pagination and a listing page in the
  // Starlight frame must clear WCAG in both colour modes.
  {
    name: 'Paged hub (/guides/paged-hub/)',
    path: ROUTES.pagedHub,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  {
    name: 'Paged hub listing page (/guides/paged-hub/page/2/)',
    path: ROUTES.pagedHubPage,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  // markua-decks (#47, WP04) — the Markua-capable OUT-OF-FRAME deck. No
  // `renderWait`: the callouts/wrapper/attribute/figure constructs are build-time
  // SSR (not a client render), so the guardRoots are present the moment the
  // route serves and are checked by the `.count()` gate directly.
  {
    name: 'Markua-capable deck (/presentations/markua-deck/)',
    path: ROUTES.markuaDeck,
    shell: 'deck',
    guardRoots: DECK_MARKUA_GUARD_ROOTS,
  },
  // ars-rethorica-example (WP09 T035) — the rhetoric hub, an in-frame Starlight
  // Hub-layout landing. Same chrome pattern as the sibling prose/hub routes; no
  // `renderWait` (no client render). Scanned in BOTH colour modes.
  {
    name: 'Rhetoric hub (/rhetoric/)',
    path: ROUTES.rhetoricHub,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  // ars-rethorica-example (WP09 T035) — Book I chapter 1, the corpus's densest
  // prose page: footnote apparatus (`class="footnotes"`) + a `{blurb}` callout
  // (`dk-callout`). Same in-frame Starlight chrome pattern as the sibling prose
  // routes; no client render, so no `renderWait`. Scanned in BOTH colour modes.
  {
    name: 'Rhetoric chapter (/rhetoric/book-one/chapter-01/)',
    path: ROUTES.rhetoricChapter,
    shell: 'starlight',
    guardRoots: STARLIGHT_GUARD_ROOTS,
  },
  // gherkin-feature-pages WP08 — a generated behaviour spec page, scanned in BOTH
  // colour modes. No `renderWait` (all build-time SSR). Its guardRoots pin the
  // generated surfaces a non-Gherkin page cannot satisfy: a step DataTable
  // (`table`), the Examples/DocString code (`pre`), and an auto-linked glossary
  // term INSIDE a step list item — so the scan cannot pass against a page whose
  // spec body failed to render.
  {
    name: 'Behaviour spec (/behaviour/shipping/book-consignment/)',
    path: ROUTES.behaviourFeature,
    shell: 'starlight',
    guardRoots: STARLIGHT_BEHAVIOUR_GUARD_ROOTS,
  },
  // gherkin-authoring-aids WP06 (FR-018) — the DRAFT generated feature page,
  // scanned in BOTH colour modes: the draft notice (warning-tinted surface) and
  // the spec card sit above the scenarios. No `renderWait` (build-time SSR).
  {
    name: 'Behaviour spec, draft (/behaviour/shipping/track-consignment/)',
    path: ROUTES.behaviourDraftFeature,
    shell: 'starlight',
    guardRoots: STARLIGHT_BEHAVIOUR_DRAFT_GUARD_ROOTS,
  },
  // gherkin-in-any-page (ADR-0051) — the in-page Gherkin demonstrator, scanned in
  // BOTH colour modes (keyword contrast, tables, the aside's role=heading
  // paragraphs). No `renderWait`: the fence stage runs at build time. The extra
  // guard root is a rendered step, which a fence left as code cannot satisfy.
  {
    name: 'Scenarios in pages (/guides/scenarios-in-pages/)',
    path: ROUTES.scenariosInPages,
    shell: 'starlight',
    guardRoots: STARLIGHT_GHERKIN_GUARD_ROOTS,
  },
  // openapi-reference-pages (WP03, NFR-003) — the reference pages, scanned in BOTH
  // colour modes: the released version's overview, the unreleased one (its badge),
  // and an operation page. No `renderWait` (all build-time SSR).
  {
    name: 'API reference, released (/reference/api/v1/)',
    path: ROUTES.openApiV1,
    shell: 'starlight',
    guardRoots: STARLIGHT_OPENAPI_GUARD_ROOTS,
  },
  {
    name: 'API reference, unreleased (/reference/api/main/)',
    path: ROUTES.openApiMain,
    shell: 'starlight',
    guardRoots: STARLIGHT_OPENAPI_GUARD_ROOTS,
  },
  {
    name: 'API reference, operation (/reference/api/v1/operations/createparcel/)',
    path: ROUTES.openApiOperation,
    shell: 'starlight',
    guardRoots: STARLIGHT_OPENAPI_OPERATION_GUARD_ROOTS,
  },
];

// axe tag set — includes wcag22aa (SC-002 / NFR-001).
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

// ---------------------------------------------------------------------------
// Collapsible TOC rail (collapsible-toc-rail-01M23HNA, WP04 — contract C-4/C-5,
// FR-004/NFR-003). `toc-rail.interaction.spec.ts` pins the collapse behaviour to a
// NAMED known-has-TOC route and asserts these guardRoots exist BEFORE it drives the
// toggle — so a page that ever loses its right-hand TOC fails the spec LOUDLY
// (non-vacuous) instead of silently exercising nothing.
//
// The chosen route is `home` (`/`): its Hub layout deliberately renders in the
// NORMAL Starlight frame (sidebar + TOC intact — Hub.astro header), it carries real
// `##` headings (`## Sections`, `## Quick reference`) so Starlight emits the on-page
// TOC, and it is the visual-regression baseline target (see the baseline note
// below). `guides/getting-started/` was the contract's alternative, but it has no
// `##`/`###` headings, so Starlight omits its TOC — home is the reliable pick.
export const TOC_RAIL_TOGGLE = '#dk-toc-toggle';
// The right-hand outline rail + Starlight's has-TOC flag (on <html>, the same
// element the collapse driver `data-toc-collapsed` and the recenter override key
// on). Their PRESENCE is what makes the collapse test meaningful.
export const TOC_RAIL_RIGHT_SIDEBAR = '.right-sidebar';
export const TOC_RAIL_HAS_TOC = 'html[data-has-toc]';
export const TOC_RAIL_ROUTE = {
  name: 'home',
  path: ROUTES.home,
  // Non-vacuity guard (the anti-laziness / anti-vacuous-green discipline): if home
  // ever drops its on-page TOC, the interaction spec fails at this gate rather than
  // reporting a clean pass against a toggle that was never there.
  guardRoots: [TOC_RAIL_RIGHT_SIDEBAR, TOC_RAIL_HAS_TOC] as const,
} as const;

// VISUAL BASELINE NOTE (WP04 T016): the collapsible-TOC toggle is GLOBAL desktop
// chrome (config.ts `tocRailIntegration`, injected unconditionally), so it renders
// on the home page too and SHIFTS its rendered pixels. The committed
// `home-{light,dark}.png` snapshots (visual.spec.ts) must therefore be regenerated
// via the CI `update-a11y-baselines.yml` workflow (a fresh render in the pinned
// `mcr.microsoft.com/playwright` container). Do NOT regenerate them locally — an
// off-container baseline is non-deterministic against the CI image (the
// determinism-hardening lesson) and would poison the gate for everyone else.

// ---------------------------------------------------------------------------
// The two lanes (layout-guards-decisions WP08, FR-012..FR-014). Contract:
// kitty-specs/layout-guards-decisions-01M59CGE/contracts/a11y-server-env.md.
// playwright.config.ts reads these, so the ports, the spec list and the axe
// subset have one definition.
// ---------------------------------------------------------------------------

/** The ports of the two a11y servers: drafts-on on A11Y_PORT, published on +1. */
export function a11yPorts(env: Record<string, string | undefined> = process.env): {
  draftsOn: number;
  published: number;
} {
  const draftsOn = Number(env.A11Y_PORT ?? 4321);
  return { draftsOn, published: draftsOn + 1 };
}

/** The projects that serve the drafts-off (published) dist. */
export const PUBLISHED_PROJECTS = ['published-light', 'published-dark'] as const;

interface ProjectInfo {
  project: { name: string };
}

/** True in `published-light` and `published-dark`. */
export function isPublishedProject(testInfo: ProjectInfo): boolean {
  return (PUBLISHED_PROJECTS as readonly string[]).includes(testInfo.project.name);
}

/**
 * True in `light` and `published-light`: the rule for a spec that runs once per
 * dist rather than once per colour mode (layout-geometry, target-size,
 * sidebar-membership). Specs that keep a literal `testInfo.project.name !== 'light'`
 * skip (sidebar-reveal, reading-width) are drafts-on only and are not in
 * `PUBLISHED_SPECS`.
 */
/** The base of the dist a project serves: a chrome fixture dist, or the example. */
export function baseFor(testInfo: ProjectInfo): string {
  const name = testInfo.project.name;
  return name.startsWith('unthemed-') || name.startsWith('title-as-index-') ? FIXTURE_BASE : BASE;
}

export function isLightProject(testInfo: ProjectInfo): boolean {
  return testInfo.project.name === 'light' || testInfo.project.name === 'published-light';
}

/**
 * The specs the published projects run (`testMatch`). Every spec listed here
 * executes in the published lane; a spec that would only skip there is left out,
 * so `--list --project published-light` matches what runs.
 *   - `published-light`: layout-geometry and target-size (the sidebar's geometry
 *     and targets, including the FR-022 reveal describe), sidebar-membership,
 *     visual (home + chrome-1920) and axe over `PUBLISHED_AXE_PAGES`.
 *   - `published-dark`: visual and axe (the others skip per test on
 *     `isLightProject`, since geometry does not depend on the colour scheme).
 * Left out: sidebar-reveal (its throttled server hard-codes `example/dist`, so it
 * cannot measure this build; layout-geometry's FR-022 describe covers the reveal
 * here), reading-width (column/pane geometry does not depend on sidebar
 * membership), and the deck, Markua, Gherkin, glossary and diagram specs, which do
 * not depend on the sidebar.
 */
export const PUBLISHED_SPECS = [
  'layout-geometry.spec.ts',
  'visual.spec.ts',
  'axe.spec.ts',
  'target-size.spec.ts',
  'sidebar-membership.spec.ts',
] as const;

/**
 * The axe pages the published projects scan: the plain in-frame chrome pages,
 * whose whole surface is header, main, sidebar and footer. The diagram, glossary,
 * Markua, Gherkin and deck entries are left out, as their specs are.
 */
export const PUBLISHED_AXE_PAGES: ReadonlyArray<AxePage> = AXE_PAGES.filter(
  (p) => p.shell === 'starlight' && p.guardRoots === STARLIGHT_GUARD_ROOTS,
);
