/**
 * The one owner of DocKitty's internal `process.env` handoffs.
 *
 * `defineDocKittyIntegrations` (the astro.config surface) and the docs loader,
 * routes and CLIs (other surfaces, sometimes other module graphs) cannot share
 * module state, so they talk through these variables. Every name is defined
 * here once, every write goes through {@link setInternalEnv} /
 * {@link deleteInternalEnv}, and a config definition starts by calling
 * {@link clearInternalEnv}, so a later config never inherits an earlier one's values.
 *
 * | Name                          | Written at | Writer                                   | Readers                                   |
 * | ----------------------------- | ---------- | ---------------------------------------- | ----------------------------------------- |
 * | DK_INDEX_BASENAME             | define     | defineDocKittyIntegrations               | docs loader, site-index-names CLI         |
 * | DK_GHERKIN_RESULTS            | define     | defineDocKittyIntegrations               | docs loader (schema.ts), scenario route   |
 * | DK_DOCS_ROOT                  | define     | defineDocKittyIntegrations               | standalone routes (routes/shared.ts)      |
 * | DK_MARKUA                     | define     | defineDocKittyIntegrations               | glossary re-derive (OnThisPage.astro)     |
 * | DK_EXCLUDE                    | define     | defineDocKittyIntegrations               | shared docs walk (docs-walk.mjs), CLIs    |
 * | DK_OPENAPI                    | define     | defineDocKittyIntegrations               | readPublication (openapi/publication.ts)  |
 * | DK_GHERKIN_ROUTE              | setup      | doc-kitty:gherkin-fence config:setup     | scenario-index route                      |
 * | DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED | define | defineDocKittyIntegrations           | site-config-eval (the include check)      |
 * | DK_PUBLISH_DRAFTS_RESOLVED    | setup      | doc-kitty:draft-publication config:setup | publishDraftsInForce (loader, routes)     |
 * | DK_CHROME_OPTIONS             | define     | defineDocKittyIntegrations               | chromeOptions() (chrome-options.ts)       |
 * | DK_SERVED_SURFACES            | routes     | doc-kitty:served-surfaces routes:resolved | servedSurfaces() (served-surfaces.ts)    |
 * | DK_PDF_OPTIONS                | define     | defineDocKittyIntegrations               | pdfOptions() (pdf-options.ts): print route, PrintControl |
 * | DK_TOM_ANNEX                  | define     | defineDocKittyIntegrations               | site-config-eval (the evidence-index gate) |
 * | DK_HUB_DATA                   | setup      | doc-kitty:route-shaping config:setup     | agent API, llms.txt, build id (#342)      |
 *
 * Readers read `process.env` at call time. Vite SSR evaluates the content config
 * and routes in a separate module graph, so module state would arrive empty.
 *
 * DocKitty sets these; adopters must never set them by hand.
 */

/** JSON `string[]` of the site's index names. */
export const DK_INDEX_BASENAME_ENV = 'DK_INDEX_BASENAME';
/** The configured Cucumber report, as given to `gherkin.results.report`. */
export const DK_GHERKIN_RESULTS_ENV = 'DK_GHERKIN_RESULTS';
/** Project-root relative path of the site's own scenario-index route. */
export const DK_GHERKIN_ROUTE_ENV = 'DK_GHERKIN_ROUTE';
/** `on` or `off`: the draft-publication setting this build resolved. */
export const DK_PUBLISH_DRAFTS_RESOLVED_ENV = 'DK_PUBLISH_DRAFTS_RESOLVED';
/** Absolute docs root the integration was configured with. */
export const DK_DOCS_ROOT_ENV = 'DK_DOCS_ROOT';

/** `on` when the site opted into Markua: the render-time glossary re-derive replays the Markua passes. */
export const DK_MARKUA_ENV = 'DK_MARKUA';

/**
 * JSON `string[]` of the docs folders the site leaves out of the build (ADR-0070),
 * relative to {@link DK_DOCS_ROOT_ENV}. Absent when the site excludes nothing.
 */
export const DK_EXCLUDE_ENV = 'DK_EXCLUDE';

/**
 * Absolute path of the JSON file holding the `OpenApiPublication` (`{ section,
 * llmsOperations, versions: [{ label, released, ext, sha256, title, apiVersion,
 * operations, rawRoute }] }`) of the `openapi` option; absent without it. The
 * file is written from the materialised list (WP02) under the openapi cache,
 * named by its digest, so the llms.txt route never re-reads a spec. It is a
 * path, not the JSON: one env string over 128 KiB makes every later `execve`
 * fail with E2BIG. Read it through `readPublication` (`openapi/publication.ts`).
 */
export const DK_OPENAPI_ENV = 'DK_OPENAPI';

/**
 * JSON `{ mode, entries, source }`: the PlantUML external-include setting this
 * config resolved (#268). Published always, sandbox included, so a config
 * evaluation can tell "resolved to sandbox" from "never defined". Outbound only:
 * the build never reads it back.
 */
export const DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV = 'DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED';

/** JSON of the page-chrome options the site set; `chromeOptions()` applies the defaults. */
export const DK_CHROME_OPTIONS_ENV = 'DK_CHROME_OPTIONS';

/**
 * JSON `ServedSurfaces`: what the site serves, detected from its resolved routes,
 * with the `openapi` flag carried from the option (its routes are injected, not
 * walked). Absent until `astro:routes:resolved` fires, so "absent" means detection
 * has not run.
 */
export const DK_SERVED_SURFACES_ENV = 'DK_SERVED_SURFACES';

/**
 * JSON `ResolvedPdfOptions` (`pdf-options.ts`, ADR-0081): which print documents and
 * PDFs this site has, resolved from `sections.yaml` and the `pdf` option. Read by the
 * print route, the print control, the served-surfaces record and the gates; never
 * derived from `dist/pdf/`, which is written after the build.
 */
export const DK_PDF_OPTIONS_ENV = 'DK_PDF_OPTIONS';

/**
 * `on` when the site opted into the evidence index (`tomAnnex: true`, #401). Outbound
 * only: the artifact gate reads it through the config evaluation, to tell an opted-in
 * site that lost its index from one that never asked for it.
 */
export const DK_TOM_ANNEX_ENV = 'DK_TOM_ANNEX';

/**
 * Absolute path of a JSON file holding `Array<[hubFolder, HubCap]>`: every
 * published `kind: Hub` hub's cap, page size, count and children (#342/#429), the
 * same data `virtual:doc-kitty/route-shaping` serves. A path, never the data (a big
 * env string breaks every later child spawn, E2BIG; see hub-data-handoff.ts).
 * Read by the agent API, `llms.txt` and the build identity. Set by the
 * route-shaping integration's `astro:config:setup` hook; absent before it.
 */
export const DK_HUB_DATA_ENV = 'DK_HUB_DATA';

/** Every internal handoff name. */
export const INTERNAL_ENV_NAMES = Object.freeze([
  DK_INDEX_BASENAME_ENV,
  DK_GHERKIN_RESULTS_ENV,
  DK_GHERKIN_ROUTE_ENV,
  DK_PUBLISH_DRAFTS_RESOLVED_ENV,
  DK_DOCS_ROOT_ENV,
  DK_MARKUA_ENV,
  DK_EXCLUDE_ENV,
  DK_OPENAPI_ENV,
  DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV,
  DK_CHROME_OPTIONS_ENV,
  DK_SERVED_SURFACES_ENV,
  DK_PDF_OPTIONS_ENV,
  DK_TOM_ANNEX_ENV,
  DK_HUB_DATA_ENV,
]);

/**
 * @param {string} name
 * @returns {void}
 */
function assertInternal(name) {
  if (!INTERNAL_ENV_NAMES.includes(name)) {
    throw new Error(`[dk-config] ${name} is not a DocKitty internal env name (expected one of ${INTERNAL_ENV_NAMES.join(', ')})`);
  }
}

/**
 * Remove every internal handoff.
 * @param {Record<string, string | undefined>} [env]
 * @returns {void}
 */
export function clearInternalEnv(env = process.env) {
  for (const name of INTERNAL_ENV_NAMES) delete env[name];
}

/**
 * Write one internal handoff.
 * @param {string} name One of {@link INTERNAL_ENV_NAMES}.
 * @param {string} value
 * @param {Record<string, string | undefined>} [env]
 * @returns {void}
 */
export function setInternalEnv(name, value, env = process.env) {
  assertInternal(name);
  env[name] = value;
}

/**
 * Remove one internal handoff.
 * @param {string} name One of {@link INTERNAL_ENV_NAMES}.
 * @param {Record<string, string | undefined>} [env]
 * @returns {void}
 */
export function deleteInternalEnv(name, env = process.env) {
  assertInternal(name);
  delete env[name];
}
