// @ts-check
import { defineConfig } from 'astro/config';
import { readFileSync } from 'node:fs';
import { defineDocKittyIntegrations } from '@open-kitty/doc-toolkit/config';
import starlightOpenAPI from 'starlight-openapi';
import { specKittyTheme } from '@open-kitty/doc-toolkit/themes/spec-kitty/index.ts';

// GitHub Pages: set these to your repo. For a project page the site is
// https://<owner>.github.io and the base is /<repo>. For a user/org page or a
// custom domain, set `site` and drop `base`.
//
// TODO(adopter): replace `spec-kitty` with the GitHub account that hosts YOUR
// fork. These are real values, not placeholders, because this example IS the
// deployed doc-kitty docsite — a literal `OWNER` here shipped a canonical URL, a
// sitemap and a repo link that all 404'd on the live site (caught by the nightly
// link smoke, which resolves the true Pages URL from the deployment).
//
// SUBPATH is for THIS repository only (ADR-0092): its Pages artifact holds two
// sites, the toolkit's own docs at /doc-kitty/ (site/) and this example under
// it, at /doc-kitty/example/. A site of your own lives at /<repo>/: set SUBPATH
// to ''.
const OWNER = 'open-kitty';
const REPO = 'doc-kitty';
const SUBPATH = '/example';
const SITE = `https://${OWNER}.github.io`;
const BASE = `/${REPO}${SUBPATH}`;

// WP10 SC-003 portability seam: the Markua preset is ON by default here (the
// atomic on-switch this WP flips). Setting `DK_MARKUA=off` builds the SAME corpus
// with the preset OFF so the preset-off portability gate can prove every Markua
// line renders as literal text (never broken markup). `DK_OUTDIR` lets that
// second build land in its own dist dir so the two builds do not overwrite each
// other. Neither env var is set in the normal build — markua stays true.
const MARKUA_ON = process.env.DK_MARKUA !== 'off';
const OUT_DIR = process.env.DK_OUTDIR ? `./${process.env.DK_OUTDIR}` : undefined;

// Redirect-coverage fixture (adopter-loader-migration #42, WP02 — FR-009,
// data-model.md E-03/E-08). Astro's native `redirects` config emits a static
// redirect stub for each entry (D-04); `src/scripts/check-redirect-coverage.mjs`
// walks the committed `example/url-baseline.txt` against the built `dist/` and
// follows this map's target chain to a live terminus (target-aware — a
// redirect to a dead page is a live 404, closed by construction per B1).
//
// WP02 seeds a SELF-CONTAINED fixture (E-08): the "from" is an old alias URL
// that never had its own content, and the "to" is a page that already exists
// today — green standalone, independent of any later rename WP.
//
// WP04 out-of-map edit (recorded, justified per E-08 — this file is WP02-owned):
// extends the map for its section rename (plans/features -> plans/missions),
// per the frozen E-08 datum. `plans/features/` did not exist in the example
// before WP04, so these two entries are added by WP04 in the SAME change that
// creates `plans/missions/` — there is no intermediate commit where the old
// URL exists without its redirect (never red between merges).
// review-cycle-1 Fix C (out-of-map edit, justified per E-08 — this file is
// WP02-owned): Astro's `redirects` config auto-prefixes the `from` key with
// `base`, but does NOT auto-prefix the `to` target — it is emitted verbatim
// into both the generated redirect stub's fallback link AND its canonical URL
// (`site` + `to`). With `to` left base-less, all three redirects landed on a
// base-less dist href (a live 404 on a based deployment) — the same class of
// bug #61 fixed for glossary/component hrefs, here in the one remaining
// base-less surface. `BASE` is prepended so the target agrees with every other
// in-site link on this site.
//
// Draft publication (sidebar-frame-header-carrier WP05, FR-015): every target
// below is a published page, so all three redirects are built whatever
// DK_PUBLISH_DRAFTS says. This config has no mode logic of its own. If a target
// is ever a draft, the toolkit's draft-publication integration warns about that
// redirect and leaves its stub out of a drafts-off build.
//
// The map lives in `redirects.json` (old URL -> new route, without the base) so
// the redirect-coverage gate can read the same declaration and report an old
// URL that leads to a draft as unpublished instead of silently accepting or
// missing it. The base loses a trailing slash first, so a root `base: '/'`
// gives `/x`, not `//x` (#261).
const REDIRECTS = Object.fromEntries(
  Object.entries(
    JSON.parse(readFileSync(new URL('./redirects.json', import.meta.url), 'utf8')),
  ).map(([from, to]) => [from, `${BASE.replace(/\/$/, '')}${to}`]),
);

// Legacy `.html` URLs (#249, ADR-0071): old URLs as an `.html`-URL generator
// (DocFX) published them, mapped to their directory URLs, without the base.
// The toolkit writes each as a flat `dist/<path>.html` stub after the build;
// `example/url-baseline.txt` baselines them for the redirect-coverage gate.
const LEGACY_HTML_REDIRECTS = JSON.parse(
  readFileSync(new URL('./legacy-redirects.json', import.meta.url), 'utf8'),
);

export default defineConfig({
  site: SITE,
  base: BASE,
  ...(OUT_DIR ? { outDir: OUT_DIR } : {}),
  redirects: REDIRECTS,
  integrations: defineDocKittyIntegrations({
    title: 'DocKitty Example',
    description: 'A minimal docsite built with DocKitty.',
    // Same value as `base` above, so the sitemap draft filter strips the base
    // prefix and compares each page's route to the draft routes with ANCHORED
    // equality (not a suffix match).
    base: BASE,
    // Starlight 0.33+ takes `social` as an array of link items (#119).
    social: [{ icon: 'github', label: 'GitHub', href: `https://github.com/${OWNER}/${REPO}` }],
    theme: specKittyTheme,
    // The "source" link in each authored page's footer. `siteDir` because this site
    // is not at the repository root.
    repository: { provider: 'github', repo: `${OWNER}/${REPO}`, branch: 'main', siteDir: 'example' },
    // Opt-in Mermaid diagrams (M5): renders the `%%`-annotated ```mermaid fence
    // on the Overview page as an accessible, token-themed `<figure>`.
    diagrams: true,
    // Opt-in Markua syntax (WP10 atomic on-switch): asides/callouts/figures/
    // crosslink-ids across the showcase corpus. Every earlier WP stayed dormant
    // until this flip. `DK_MARKUA=off` builds the same corpus preset-off for the
    // SC-003 literal-text portability gate.
    markua: MARKUA_ON,
    // Opt-in GitHub alerts (#250, ADR-0068): a top-level `> [!NOTE]`-style
    // blockquote renders as the matching native aside. guides/github-alerts is
    // the fixture.
    githubAlerts: true,
    // Opt-in evidence index (#401): builds /api/tom-annex.json from the example's
    // classified pages. Evidence index, not the contractual annex.
    tomAnnex: true,
    // WP01 flexible-section-identity (adopter-loader-migration #42, anti-laziness
    // M3): both basenames collapse to their section slug in the SAME build, so
    // WP04's `index.md`-based rename target coexists with the existing
    // README-based sections. WP02 owns this line; WP04 supplies the `index.md`
    // content only (data-model.md E-08 ownership split).
    indexBasename: ['README', 'index'],
    legacyHtmlRedirects: LEGACY_HTML_REDIRECTS,
    // Opt-in Gherkin feature pages (ADR-0046, gherkin-feature-pages WP08 on-switch):
    // every `*.feature` under `example/features/` is codegen'd in
    // `astro:config:setup` into one `kind: Specification` page (plus directory
    // hubs) under `docs/behaviour/`. The generated pages are committed, and
    // `pnpm validate:features` drift-checks them in CI with these SAME values as
    // CLI flags — src/tests/gherkin-example.test.ts keeps the two equal.
    //
    // In-page Gherkin (ADR-0051) is on too: `fences` defaults to true, so a
    // ```gherkin fence on any page renders as a structured scenario. `includeRoots`
    // are the only directories a `::gherkin{src=…}` include may read: `features`
    // (also a generated-pages source) and `scenarios`, which holds the copy of
    // spec-kitty's `init.feature` that guides/scenarios-in-pages embeds. It is
    // not in `sources`, so it gets no generated page.
    //
    // `titles` names a hub whose directory name cannot spell its title (#125):
    // `features/hr/` would otherwise be titled "Hr" in its hub and the sidebar.
    //
    // Scenario results (ADR-0055): `reports/cucumber.ndjson` is a real Cucumber
    // Messages report of those files (see reports/PROVENANCE.txt). Every
    // generated feature page and every include shows each scenario's result
    // from it; the committed pages themselves never change.
    //
    // `defaultGlossaryContext` (#197) gives every feature under a source folder
    // its glossary context, so no feature repeats `@dk:context`: `policy` is a
    // term in both `shipping` and `hr`, and the HR page resolves it to `hr`.
    // A feature's own `@dk:context` tag still wins. `pnpm validate:features`
    // restates it as `--default-glossary-context` flags. See
    // docs/guides/consumer-setup.md (Gherkin feature pages).
    //
    // `lint.imperativeSteps` (#196) warns at build time about a Given/When step
    // that scripts the UI ("click", "fill in", a quoted CSS selector) instead of
    // describing behaviour. The example's features and fences are written to
    // pass it with zero warnings; it never changes a generated page, so it has
    // no CLI flag. See docs/guides/consumer-setup.md and docs/guides/authoring.md.
    // Opt-in OpenAPI reference pages (mission openapi-reference-pages): each spec is
    // rendered at build time under /reference/api/<label>/ with the raw document
    // beside it. `v1` and `v1-1` are released; `main` is unreleased and carries the
    // badge. `v1` and `main` are explicit; `v1-1` is the tagged-release archive
    // (WP08): the glob matches only openapi/v1-*.yaml and the label pattern takes
    // the hyphenated stem. Archive matches follow the explicit specs (FR-023), so
    // the version nav lists v1, main, v1-1. The label is `v1-1`, not `v1.1`,
    // because the pinned renderer slugifies page routes (a dot would drop:
    // `v1.1` → `v11`); the archive refuses a derived label containing a dot.
    // `v1` carries deleteParcel, an operation no other version has (the switcher's
    // fallback case).
    openapi: {
      // The adopter imports the renderer; the toolkit never imports the peer.
      renderer: starlightOpenAPI,
      specs: [
        { path: 'openapi/v1.yaml', label: 'v1', released: true },
        { path: 'openapi/main.yaml', label: 'main', released: false },
      ],
      archive: { glob: 'openapi/v1-*.yaml', labelPattern: '(v1-\\d+)', released: true },
    },
    // Print documents and PDFs (ADR-0081): the whole-site PDF on top of the section
    // PDFs that sections.yaml enables (architecture, guides).
    pdf: { site: true },
    gherkin: {
      sources: ['features'],
      section: 'behaviour',
      includeRoots: ['features', 'scenarios'],
      titles: { hr: 'HR' },
      defaultGlossaryContext: { shipping: 'shipping', hr: 'hr' },
      lint: { imperativeSteps: true },
      results: 'reports/cucumber.ndjson',
    },
  }),
});
