/**
 * Frontmatter schema + content loader for DocKitty.
 *
 * `docKittyDocsSchema` extends Starlight's docs schema with the convention's
 * metadata (velvet-tiger/common-docs v1.2 fields + a Kitty `agent` extension).
 * `docKittyDocsLoader` reads the repo-root `docs/` tree and implements the
 * README-as-index twist by rewriting entry ids at load time.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
// Zod 4 from Astro itself (#119): `docsSchema({ extend })` merges this schema
// into Starlight's, so both must come from the one Zod Astro ships.
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';
// Starlight re-exports its schema helper here; kept as the single Starlight
// touch point so the rest of the toolkit stays framework-light.
import { docsSchema } from '@astrojs/starlight/schema';
import {
  DK_INDEX_BASENAME_ENV,
  formatInstant,
  formatRouteCollisions,
  normaliseInstant,
  NOT_A_DATE_MESSAGE,
  parsePublishedIndexBasenames,
} from './vocabulary-core.mjs';
import {
  readmeToIndexId,
  resolveIndexEntries,
  ROOT_ENTRY_ID,
  isDraftEntry,
  expectedDocType,
  type IndexBasenameOption,
} from './metadata.js';
import {
  resolveSectionRegistry,
  sectionTypes,
  sectionSubtypes,
  sectionIds,
  type SectionRegistry,
} from './sections.js';
// Canonical vocabulary sets live in ONE place (#49 IC-01/IC-02): the fs-free,
// Astro-free `vocabulary-core.mjs`. `schema.ts` consumes them rather than
// hand-mirroring — `DOC_TYPES` and `Kind` derive straight from the core's
// JSDoc-const literal tuples. `doc_status` is charter-aware (extend-only), so it
// is an OPEN string here (see `docKittyFields.doc_status`) rather than a static
// `z.enum(STATUSES)`; the canonical `STATUSES` set stays the core's reference for
// the bare-Node gate's warn-not-fail legality check (documentation-charter WP03).
import {
  compareCodeUnit,
  DOC_TYPES,
  KINDS,
  missingStatusFields,
  normalizeIndexBasenames,
  statusFieldProblem,
} from './vocabulary-core.mjs';
import { retiredStampProblem } from './generator-stamp.mjs';
import { resolveGovernance } from './vocabulary-loader.mjs';
import { PRODUCER_REGISTRY, type OwnershipScope } from './producers.mjs';
import { publishDraftsInForce } from './draft-publication.mjs';
import { excludedFoldersFor, walkMarkdownPaths } from './docs-walk.mjs';
import {
  DK_GHERKIN_RESULTS_ENV,
  gherkinIncludeSources,
  includeFile,
  includeHash,
  INCLUDE_MARKER,
  mayShowResults,
  reportHash,
} from './gherkin/include-scan.mjs';
import { isInside } from './gherkin/include-path.mjs';

export { readmeToIndexId };

// Re-exported from the core so existing importers (`section-type-parity.test.ts`,
// `type-registry-authority.test.ts`, the per-kind layout `Kind` type) keep their
// `schema.ts` import path while the definition stays single-sourced (NFR-001).
export { DOC_TYPES, KINDS };

export type Kind = (typeof KINDS)[number];

/**
 * The registry-derived section-default `type` expectation for a page path (issue
 * #24). Runs in the Astro build context, so it consumes the section registry:
 * `registry` is the parsed `sections.yaml` (pass `loadSectionRegistry(docsRoot)`),
 * from which `sectionTypes` gives the section-default `id → type` authority; the
 * sub-path subtypes are applied on top by the pure `expectedDocType`. A `null`
 * registry (no `sections.yaml`) gracefully falls back to the frozen section-type
 * map, so a registry-less tree still derives an expectation.
 *
 * This is ADVISORY, matching the open-vocabulary posture (FR-003, ADR-0004): the
 * `type` field stays `z.string().optional()` in the schema, an unknown `type`
 * remains a warning (the standalone gate prints it), and a mismatch against this
 * expectation is a warning — never a hard schema error. `null` means "no
 * section-default expectation" (unknown section), i.e. no check.
 */
export interface ExpectedTypeForPathOptions {
  /**
   * Sink for the non-fatal "renamed to an unregistered section id" warning
   * (US2-AS5). Defaults to `console.warn`, matching `sections.ts`'s `warn`
   * option pattern.
   */
  warn?: (message: string) => void;
}

export function expectedTypeForPath(
  relPath: string,
  registry: SectionRegistry | null,
  options: ExpectedTypeForPathOptions = {},
): string | null {
  const typesBySection = registry ? sectionTypes(registry) : undefined;
  const subtypesBySection = registry ? sectionSubtypes(registry) : undefined;
  if (registry) {
    // US2-AS5: a registry IS present, so an id with NO entry at all (not
    // merely one that omits `type`/`subtypes`, e.g. `faq`) is the documented
    // "renamed to an unregistered id" condition — surfaced as a warning, never
    // a silent mis-type or a hard failure.
    const section = relPath.split('/')[0] ?? '';
    if (section !== '' && !sectionIds(registry).has(section)) {
      const warn = options.warn ?? ((m: string) => console.warn(`[dk-metadata] ${m}`));
      warn(
        `section "${section}" (from "${relPath}") is not registered in sections.yaml — ` +
          `falling back to the documented default (untyped); if this is a renamed section, ` +
          `add a registry entry for "${section}"`,
      );
    }
  }
  return expectedDocType(relPath, typesBySection, subtypesBySection);
}

/**
 * Convenience wrapper that resolves the section registry for `<docsRoot>` through
 * the CHARTER-AWARE path (charter → legacy `sections.yaml` → default, WP03) and
 * derives the expected `type` for `relPath` from it (issue #24, FR-005). A missing
 * registry falls back to the frozen section-type map. Reads the filesystem, so it
 * is for the build/generator side; the pure {@link expectedTypeForPath} is the
 * unit-testable core. Uses {@link resolveSectionRegistry} so the Astro-side type
 * derivation honors a charter-declared section registry, matching the bare-Node
 * gate's `resolveGovernance` precedence (parity).
 */
export function expectedTypeForPathInRoot(
  relPath: string,
  docsRoot = 'docs',
  options: ExpectedTypeForPathOptions = {},
): string | null {
  return expectedTypeForPath(relPath, resolveSectionRegistry(docsRoot), options);
}

/**
 * Description upper bound (chars). Mirrors `DESCRIPTION_MAX` in
 * `src/scripts/validate-frontmatter.mjs`; the schema/validator parity test
 * (`src/tests/schema-validator-parity.test.ts`) fails if the two ever disagree
 * on the `err/description-too-long.md` fixture, binding this value to the gate.
 */
export const DESCRIPTION_MAX = 180;

// OKF instants (#177, ADR-0059): `normaliseInstant` in the vocabulary core is the
// ONE parser — `z.coerce.date()` must not be a second one. A date-only value reads
// as midnight UTC and a non-`Z` offset is a valid instant; the standalone gate
// (not this schema, which has no warning channel) warns on both.
const instantDate = z.preprocess((v) => normaliseInstant(v)?.date ?? v, z.date({ message: NOT_A_DATE_MESSAGE }));

// A stamp's `at` stays a string whatever YAML did to it: a `Date` becomes the
// canonical `YYYY-MM-DDTHH:MM:SSZ` form, and the same parser as `updated` checks it (#227).
const stampAt = z
  .preprocess((v) => (v instanceof Date ? formatInstant(v) : v), z.string({ message: NOT_A_DATE_MESSAGE }))
  .refine((s) => normaliseInstant(s) !== null, {
    // A legacy `sha256:` value is a retired stamp, not a mistyped date: say so (one wording, shared with the gate).
    error: (issue) => retiredStampProblem({ at: issue.input }) ?? NOT_A_DATE_MESSAGE,
  });

const stamp = z.object({ by: z.string(), at: stampAt, content_hash: z.string().optional() });

const agentHints = z
  .object({
    discoverable: z.boolean().default(true),
    priority: z.number().min(0).max(1).default(0.5),
    keywords: z.array(z.string()).default([]),
  })
  // `.prefault`, not `.default`: Zod 4 returns a `.default` value as the output
  // untouched, so the inner defaults above would never apply (#119).
  .prefault({});

/**
 * The DocKitty frontmatter fields, layered on Starlight's.
 *
 * Required by the convention: `title`, `description`, `doc_status`, `updated`,
 * `type`, `kind`. To keep partially-scaffolded stubs from breaking the build,
 * `doc_status` defaults to `draft` and `updated`/`type`/`kind` are lenient
 * here; the standalone `validate-frontmatter.mjs` gate enforces strict presence
 * by path (e.g. the bundle-root `README.md` is exempt from `type` and carries
 * `okf_version`, but still requires `doc_status` and `kind`).
 */
export const docKittyFields = {
  // `title` and `description` come from Starlight's own schema; description is
  // re-declared required to match the convention, with the same >180 upper bound
  // the standalone validator enforces (parity test guards the two agree).
  description: z.string().max(DESCRIPTION_MAX),
  // Charter-aware lifecycle status (documentation-charter WP03, C-004/FR-005).
  // The canonical `STATUSES` are the shipped defaults, but the charter's
  // `statuses.add` axis is EXTEND-ONLY — an adopter may add lifecycle values, so
  // a page using a charter-added status must still build. A static `z.enum` can
  // only encode the canonical tuple (an added value is unknown at schema-build
  // time), so — matching the already-open `kind` axis and the `type` axis above
  // — the build schema accepts any non-empty string here and defaults to
  // `draft`. The LEGAL set (canonical ∪ added) lives in the core and is enforced
  // as a WARN-not-fail advisory by the bare-Node gate (`validate-frontmatter.mjs`
  // consults `resolveGovernance(docsRoot).legalStatuses`); keeping the build side
  // lenient is what holds the schema/gate parity (a truly-unknown status warns on
  // the gate and builds on the site — never a hard divergence). `STATUSES` stays
  // the canonical reference set exported from the core for that gate check.
  doc_status: z.string().min(1).default('draft'),
  updated: instantDate.optional(),
  // Open vocabulary (FR-003): a non-canonical `type` is ADVISORY, not a build
  // failure — the site schema accepts any string; the standalone validator warns
  // on a value outside DOC_TYPES (which stays exported for that warn check).
  type: z.string().optional(),
  // Open vocabulary (ADR-0009): site schema is permissive, the standalone
  // validator warns on a value outside `KINDS`.
  kind: z.string().optional(),
  // Index files (#177). Lenient on purpose: an unquoted `0.2` parses to a number
  // and must not fail the build; the standalone gate warns (`checkOkfVersion`).
  okf_version: z.union([z.string(), z.number()]).optional(),
  authors: z.array(z.string()).optional(),
  // A related ref is a bare slug or `{ ref, note? }` (ADR-0009). Ref integrity
  // is enforced by the build and `check-links.mjs`, not by shape here.
  related: z
    .array(
      z.union([
        z.string(),
        z.object({ ref: z.string(), note: z.string().optional() }),
      ]),
    )
    .optional(),
  external_references: z
    .array(
      z.union([
        z.object({
          url: z.string(),
          title: z.string(),
          note: z.string().optional(),
        }),
        z.object({ type: z.string(), id: z.string() }),
      ]),
    )
    .optional(),
  // TOM classification (ADR-0080): a bare measure id or `{ measure, scope?, note? }`.
  // Ids are resolved against the measures catalog by the content-graph and agent
  // page routes (build-fatal on a miss); this only shapes the entries. Mirrored
  // in validate-frontmatter.mjs (parity test).
  tom_classification: z
    .array(
      z.union([
        z.string().min(1),
        z.object({
          measure: z.string().min(1),
          scope: z.enum(['system', 'organisation']).optional(),
          note: z.string().optional(),
        })
          // Strict: an unknown key such as `scop` is an error, so a typo never
          // silently falls back to the default scope.
          .strict(),
      ]),
    )
    .optional(),
  audience: z
    .array(z.object({ profile: z.string(), guidance_text: z.string() }))
    .optional(),
  moscow: z
    .object({
      level: z.enum(['Must', 'Should', 'Could', "Won't"]),
      rationale: z.string(),
    })
    .optional(),
  // Page hero + default social image; `alt` is required for accessibility.
  hero_image: z.object({ src: z.string(), alt: z.string() }).optional(),
  social_thumb: z
    .union([z.object({ src: z.string(), alt: z.string() }), z.string()])
    .optional(),
  tags: z.array(z.string()).optional(),
  // Plain string (not `.url()`): aligned with the standalone validator (the
  // doc-sanity gate), so a non-URL `resource` does not pass validate but fail
  // the build. Parity test guards this alignment going forward.
  resource: z.string().optional(),
  // Starlight deep-merges this into its own `sidebar` object, so `label`, `order`,
  // `hidden`, `badge` and `attrs` stay. `prefault` matches its: a page with no `sidebar`
  // still parses to the defaults Starlight reads. The name is checked by the
  // sidebar-icons integration (FR-027), which reads the raw frontmatter.
  sidebar: z.object({ icon: z.string().optional() }).prefault({}),
  generated: stamp.extend({ content_hash: z.string().optional() }).optional(),
  // A list of stamps, or one bare mapping (normalised to a list).
  verified: z
    .preprocess((v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? [v] : v), z.array(stamp))
    .optional(),
  sources: z
    .array(z.object({ resource: z.string(), title: z.string() }))
    .optional(),
  stale_after: instantDate.optional(),
  // Persona attribute fields (ADR-0019): present on `kind: Persona` pages.
  // Kept OPTIONAL here — `kind` is open `z.string()`, so no clean per-kind
  // discriminated union exists in the build schema; requiredness for
  // `kind === Persona` is the standalone validator's job (WP03), preserving the
  // schema (lenient) / validator (strict, contextual) parity M1 established.
  role: z.string().optional(),
  goals: z.array(z.string()).optional(),
  responsibilities: z.array(z.string()).optional(),
  // Glossary page-local fields (ADR-0028, M4). Both OPTIONAL and purely additive:
  // a page with neither validates and renders exactly as before (NFR-002).
  //  - `glossary_context` names the bounded context the page belongs to, so the
  //    auto-linker (ADR-0027) resolves a term to the right definition and can
  //    settle a collision the page context covers. Not inherited in v1.
  //  - `glossary_autolink` (absent = `true` at read sites) opts the whole page
  //    out of auto-linking (FR-008); `:term` links still work and are still
  //    listed. The site schema is lenient; an unknown `glossary_context` is a
  //    build warning in the plugin layer, not a schema error.
  glossary_context: z.string().optional(),
  glossary_autolink: z.boolean().optional(),
  // `kind: Schematic` pages (ADR-0067): the JSON Schema file the page documents,
  // relative to the project root. Read by the remark plugin and the OKF export.
  schematic_path: z.string().optional(),
  // The sidebar child cap of the hub this page indexes (#341): a hub with more
  // published children than this shows its index link and one entry to the hub.
  // Wins over the section's and the site's `sidebar.childCap`. Mirrored in the
  // standalone gate; the build-time reader takes it from the raw frontmatter.
  sidebar_child_cap: z.number().int().positive().optional(),
  // The paged hub listing (#342): this hub's listing page size; wins over the section's and the site's `hub.pageSize`.
  hub_page_size: z.number().int().positive().optional(),
  // ADR fallbacks (#248, ADR-0069). The Hub's ADR cards read a frontmatter
  // `status` when the body has no `## Status` section, and `date` when `updated`
  // is absent. The schema drops undeclared keys, so they are declared here.
  // `unknown`, not a stricter type: a page that set either key built before
  // they were declared, and must still build; the ADR extractor ignores a
  // non-string status and shows an unparseable date as written.
  status: z.unknown().optional(),
  date: z.unknown().optional(),
  // Kitty extension.
  agent: agentHints,
};

/**
 * Starlight docs schema extended with the convention's metadata. Pass to
 * `defineCollection({ schema: docKittyDocsSchema() })` in a site's
 * `content.config.ts`.
 */
export function docKittyDocsSchema() {
  return docsSchema({
    extend: z.object(docKittyFields),
  });
}

export interface DocKittyLoaderOptions {
  /**
   * Directory (relative to the site root) holding the Common Docs tree.
   * Defaults to the repo-root `docs/` — the convention's native location.
   */
  base?: string;
  /**
   * Glob patterns to include. Only the default is supported: the route table,
   * the draft sweep and the link gates walk the tree with `walkMarkdownPaths`,
   * which cannot see a narrowed pattern, so the loader rejects any other value
   * rather than let the table list pages the loader never loads. To leave
   * folders out of the site, set `exclude` on `defineDocKittyIntegrations`
   * (ADR-0070): the walk and this loader both honour it.
   */
  pattern?: string | string[];
  /**
   * @deprecated Set `indexBasename` once, in `defineDocKittyIntegrations`; the
   * loader reads it from there (FR-007). Move the value there and delete it here. A value that differs
   * from the integration's is a build error. It is only used when the loader runs
   * without the integration (unit tests, a custom pipeline).
   */
  indexBasename?: IndexBasenameOption;
  /**
   * Resolved ownership scopes per producer id (#330), narrowing the producer
   * registry's defaults: the same option `validate()` takes as `producerScopes`.
   * A site that sets `gherkin.section` passes the section here, so the build and
   * the gate agree on which pages are generated. Nothing resolves it from the site
   * config yet (ADR-0083).
   */
  producerScopes?: Record<string, OwnershipScope | undefined>;
}

/** The names the integration published, or undefined when it has not run. */
function publishedIndexBasenames(): string[] | undefined {
  return parsePublishedIndexBasenames(process.env[DK_INDEX_BASENAME_ENV]);
}

/**
 * The index names the loader uses (FR-007). Read at load time, not when the
 * loader is built: Astro evaluates the site config, and so the integration,
 * before it loads `content.config.ts`, but a module that builds the loader at
 * import time must not depend on that order.
 */
function resolveLoaderIndexBasenames(option: IndexBasenameOption | undefined): string[] {
  const published = publishedIndexBasenames();
  if (option === undefined) return published ?? normalizeIndexBasenames(undefined);
  const given = normalizeIndexBasenames(option);
  if (published === undefined) return given;
  // The same set of names, ignoring order and case, as the CLIs compare them; the
  // integration's order wins (the first name decides generated page names).
  const key = (names: string[]) => JSON.stringify([...new Set(names.map((n) => n.toLowerCase()))].sort());
  if (key(given) !== key(published)) {
    throw new Error(
      `[dk-loader] indexBasename ${JSON.stringify(given)} passed to docKittyDocsLoader does not match ` +
        `indexBasename ${JSON.stringify(published)} set in defineDocKittyIntegrations. Move the value to ` +
        `defineDocKittyIntegrations({ indexBasename: [...] }) in astro.config.*, then delete it from ` +
        `docKittyDocsLoader in content.config.ts; the loader reads it from the integration.`,
    );
  }
  return published;
}

// ---------------------------------------------------------------------------
// Content-layer freshness for Gherkin pages (ADR-0051 decisions 5 and 11)
//
// `glob()` re-renders an entry only when `generateDigest(contents)` differs
// from the digest it stored, and its dev watcher reacts only to the files its
// own pattern matches. A page that includes a `.feature` file through
// `::gherkin{src="…"}` would therefore keep its old HTML, in `astro dev` and in
// a local incremental build, when only the `.feature` file changes. The two
// halves of the fix:
//
//  1. Digest. The page digest also covers the bytes of every file the page
//     includes, so a changed include re-renders the page, an unchanged one keeps
//     the cached render, and a page without `::gherkin` keeps exactly the digest
//     `glob()` would have computed (no existing cache is invalidated).
//  2. Watch. A reverse map from each included file to the pages that include it.
//     A `change`, `add` or `unlink` of an included file is re-emitted as a
//     `change` of each dependent page, which reaches `glob()`'s own handler.
//
// A failed Gherkin render never becomes a cache hit (decision 5). Astro 7's
// `glob()` rethrows a render error after logging it (glob.js:141-145), before
// `store.set`, so the page is never stored and the sync, and with it the build
// or `astro sync`, fails. On Astro 5 `glob()` only logged the error and stored
// the page with no HTML, which needed the failed-render bookkeeping this file
// carried until #119; that bookkeeping is gone. `docs-loader-includes.test.ts`
// pins the new contract.
//
//  3. Results (ADR-0055 decision 10). With `gherkin.results` set, the
//     integration names the report in `DK_GHERKIN_RESULTS`. A page that may
//     show results (an include, or a generated feature page: `mayShowResults`)
//     also folds the report's hash into its digest, so a new report re-renders
//     exactly those pages, and the report is watched like an include: a
//     `change`, `add` or `unlink` re-emits a `change` for each of them. Pages
//     that cannot show results keep `glob()`'s digest, and with no report set
//     every digest is the one before (no existing cache is invalidated).
//
// ASTRO INTERNALS — re-checked under #119 against `astro@7.4.0`
// `dist/content/loaders/glob.js` (line numbers below are from Astro 5.18.2; the
// facts still hold on 7.4.0, except the render-error fact noted above):
//  - `syncData` is private to the loader closure (glob.js:47). The only way to
//    re-sync one entry from outside is the watcher: `onChange` (glob.js:238-249)
//    re-reads the file and runs `syncData` for it.
//  - `syncData` awaits `entryType.getEntryInfo({ contents, fileUrl })`
//    (glob.js:61-64) and then calls `generateDigest(contents)` with the same
//    string (glob.js:81). `generateDigest` sees the raw file
//    contents only, never the path, and is synchronous; the entry is skipped
//    when the digest is unchanged (glob.js:83-92). `getEntryInfo` is therefore
//    the seam that knows the page's path, and it is where the reverse map is
//    built: it runs for every entry on every sync, cache hit or not.
//  - The stored digest is compared by equality (glob.js:83).
//  - The loader context's `entryTypes` is a fresh `Map` per collection sync
//    (content-layer.js:94) and the watcher is a proxy that drops every listener
//    added through it on a full re-sync (content-layer.js:185, watcher.js).
//
// No include-root containment happens here: the loader is built in the site's
// own `content.config.ts` and never sees `gherkin.includeRoots`. The remark stage
// refuses an include outside the roots, so at worst this re-renders a page whose
// build then fails anyway. The loader still never reads what the stage would
// refuse to read (a non-relative `src`, a device, a FIFO, a huge file): see
// `gherkin/include-scan.mjs`, which also keeps the scan out of the public
// `./schema` entry. `src` resolves against `process.cwd()`, as the stage does
// (`gherkin-fence.ts`, `options.root ?? process.cwd()`).
// ---------------------------------------------------------------------------

/** One content entry type, as far as this file uses it (Astro's `ContentEntryType`). */
interface EntryType {
  getEntryInfo?(params: { fileUrl: URL; contents: string }): EntryInfo | Promise<EntryInfo>;
}
type EntryInfo = { body?: unknown } & Record<string, unknown>;
/**
 * The context `glob()` actually receives. `entryTypes` is passed by the content
 * layer (content-layer.js:94) and read by `glob()` (glob.js:42) but is not part
 * of the public `LoaderContext` type, which is one more reason this is #119 work.
 */
type GlobLoaderContext = LoaderContext & { entryTypes?: Map<string, EntryType> };
type Watcher = NonNullable<LoaderContext['watcher']>;

/**
 * The freshness state of one docs loader: the include reverse map and the
 * watcher listeners, kept across the loader's syncs. `wrap(context)` returns the
 * loader context to hand to `glob()` for one sync.
 */
function createGherkinTracker() {
  /** Absolute included file → absolute paths of the pages that include it. */
  const dependents = new Map<string, Set<string>>();
  /** Absolute page path → the absolute files it includes (to drop stale edges). */
  const includesOf = new Map<string, Set<string>>();
  /** Files outside the project root already handed to `watcher.add`. */
  const watchedOutside = new Set<string>();
  let listening: { watcher: Watcher; onInclude: (p: string) => void; onUnlink: (p: string) => void } | null =
    null;
  /** Absolute paths of the pages that may show results (point 3 above). */
  const resultPages = new Set<string>();
  /** The configured report, absolute, as last read from `DK_GHERKIN_RESULTS`. */
  let reportFile: string | null = null;

  /** Replace the edges of `page` with `files`. */
  const record = (page: string, files: string[]): void => {
    for (const file of includesOf.get(page) ?? []) {
      const pages = dependents.get(file);
      pages?.delete(page);
      if (pages?.size === 0) dependents.delete(file);
    }
    if (files.length === 0) {
      includesOf.delete(page);
      return;
    }
    includesOf.set(page, new Set(files));
    for (const file of files) {
      let pages = dependents.get(file);
      if (!pages) dependents.set(file, (pages = new Set()));
      pages.add(page);
    }
  };

  const listen = (watcher: Watcher): void => {
    if (listening) {
      listening.watcher.off('change', listening.onInclude);
      listening.watcher.off('add', listening.onInclude);
      listening.watcher.off('unlink', listening.onUnlink);
    }
    // An included file changed, appeared or went away: re-sync each page that
    // includes it through `glob()`'s own `change` handler (glob.js:238-249). A
    // page deleted since is skipped, so `glob()` never logs a read error for it.
    //
    // The re-emitted `change` reaches this listener again, synchronously. An
    // include names a `.feature` file (`include-scan.mjs`), never a page, so a
    // page is never a key of `dependents`: the re-entrancy guard below and the
    // `page !== abs` check are UNREACHABLE today. They are kept on purpose, as
    // defence in depth: should an included file ever be a page (the `.feature`
    // rule relaxed), a page including itself or two including each other would
    // recurse until the stack overflows. With them, only the outermost call
    // re-emits: a page that includes the changed file is re-synced once, the
    // pages that include THAT page are not chased (an include is never
    // recursive, so their output does not change), and a page is never
    // re-emitted for its own change.
    let reemitting = false;
    const onInclude = (changed: string): void => {
      if (reemitting) return;
      const abs = path.resolve(changed);
      const pages = dependents.get(abs);
      if (!pages) return;
      reemitting = true;
      try {
        for (const page of [...pages].sort(compareCodeUnit)) {
          if (page !== abs && existsSync(page)) watcher.emit('change', page);
        }
      } finally {
        reemitting = false;
      }
    };
    const onUnlink = (deleted: string): void => {
      const abs = path.resolve(deleted);
      if (includesOf.has(abs)) record(abs, []);
      resultPages.delete(abs);
      onInclude(abs);
    };
    // The report changed, appeared or went away: re-sync every page that may
    // show results. A report is never a page, so this cannot recurse.
    const onReport = (changed: string): void => {
      if (reportFile === null || path.resolve(changed) !== reportFile) return;
      for (const page of [...resultPages].sort(compareCodeUnit)) {
        if (existsSync(page)) watcher.emit('change', page);
      }
    };
    const onAny = (changed: string): void => {
      onInclude(changed);
      onReport(changed);
    };
    const onAnyUnlink = (deleted: string): void => {
      onUnlink(deleted);
      onReport(deleted);
    };
    watcher.on('change', onAny);
    watcher.on('add', onAny);
    watcher.on('unlink', onAnyUnlink);
    listening = { watcher, onInclude: onAny, onUnlink: onAnyUnlink };
  };

  const wrap = (context: GlobLoaderContext): GlobLoaderContext => {
    const { generateDigest, watcher } = context;
    const cwd = process.cwd();
    const projectRoot = fileURLToPath(context.config.root);
    // The include sources of each page body seen in this sync, keyed by the raw
    // contents `generateDigest` will be handed next (glob.js:61-81). Only
    // contents holding the marker are kept, and only the most recent ones: a
    // long dev session re-reads the same pages, and `glob()` syncs at most 10
    // files at once (glob.js:187), so an evicted entry was consumed long ago.
    const sourcesByContents = new Map<string, string[]>();
    const SOURCES_KEPT = 256;

    const wrapType = (entryType: EntryType): EntryType => {
      const { getEntryInfo } = entryType;
      if (typeof getEntryInfo !== 'function') return entryType;
      // A prototype-linked copy, so `in` checks and every other member
      // `glob()` reads (`getRenderFunction`, `contentModuleTypes`) still hold.
      const wrapped: EntryType = Object.create(entryType);
      wrapped.getEntryInfo = async (params: { fileUrl: URL; contents: string }) => {
        const info = await getEntryInfo.call(entryType, params);
        // The body is what the remark stage renders (frontmatter removed), so
        // the sources come from it rather than from the raw contents.
        const body = typeof info.body === 'string' ? info.body : params.contents;
        const sources = gherkinIncludeSources(body);
        if (params.contents.includes(INCLUDE_MARKER)) {
          sourcesByContents.delete(params.contents);
          sourcesByContents.set(params.contents, sources);
          if (sourcesByContents.size > SOURCES_KEPT) {
            sourcesByContents.delete(sourcesByContents.keys().next().value as string);
          }
        }
        const files = sources.flatMap((src) => includeFile(src, cwd) ?? []);
        const pagePath = fileURLToPath(params.fileUrl);
        record(pagePath, files);
        if (mayShowResults(params.contents)) resultPages.add(pagePath);
        else resultPages.delete(pagePath);
        if (watcher) {
          for (const file of files) {
            if (watchedOutside.has(file) || isInside(file, projectRoot)) continue;
            watchedOutside.add(file);
            watcher.add(file);
          }
        }
        return info;
      };
      return wrapped;
    };

    // The report (point 3), read per sync: a config reload may set or clear it.
    const report = process.env[DK_GHERKIN_RESULTS_ENV];
    reportFile = report ? path.resolve(cwd, report) : null;

    const digest: LoaderContext['generateDigest'] = (data) => {
      const base = generateDigest(data);
      if (typeof data !== 'string') return base;
      const folded: string[] = [];
      if (data.includes(INCLUDE_MARKER)) {
        // A miss means `glob()` no longer calls `getEntryInfo` first: fall back to
        // parsing the raw contents, frontmatter and all.
        const sources = sourcesByContents.get(data) ?? gherkinIncludeSources(data);
        folded.push(...sources.map((src) => `${src}\0${includeHash(src, cwd)}`));
      }
      if (report && mayShowResults(data)) folded.push(`results\0${report}\0${reportHash(report, cwd)}`);
      if (folded.length === 0) return base;
      return generateDigest([base, ...folded].join('\n'));
    };

    if (watcher) {
      listen(watcher);
      if (reportFile && !watchedOutside.has(reportFile) && !isInside(reportFile, projectRoot)) {
        watchedOutside.add(reportFile);
        watcher.add(reportFile);
      }
    }
    // Without `entryTypes` (another Astro) there is no reverse map, so no dev
    // re-sync; the digest still folds the includes, from the raw contents.
    const { entryTypes } = context;
    return {
      ...context,
      generateDigest: digest,
      ...(entryTypes instanceof Map
        ? { entryTypes: new Map([...entryTypes].map(([ext, entryType]) => [ext, wrapType(entryType)])) }
        : {}),
    };
  };

  return { wrap };
}

/**
 * Content loader that globs Markdown under `base` and applies the configurable
 * index-basename rule (FR-001/FR-002/FR-003/FR-004).
 *
 * The reserved `log.md` (an optional, frontmatter-free change log) is excluded
 * so it never fails schema validation.
 *
 * Route collision (FR-004): the id map is resolved ONCE, lazily, via a
 * synchronous pre-scan of `base` (`resolveIndexEntries`) — Astro's `generateId`
 * callback sees one entry at a time with no sibling context, so finding two
 * files served at one route needs the whole tree. A collision is fatal: the
 * scan throws one error naming every colliding path (`formatRouteCollisions`),
 * exactly like the integration and `check-links --strict`.
 *
 * NOTE: depending on the installed Starlight version, Starlight may expect its
 * own `docsLoader()` wrapper or a specific way to point the `docs` collection
 * outside `src/content/docs`. This returns Astro's `glob` loader with the id
 * mapping; confirm the wiring when versions are pinned during build set-up.
 *
 * Draft publication: this loader is where `DK_PUBLISH_DRAFTS` takes effect. The
 * default is `on` (drafts are kept, with `pagefind: false`); `off` drops them. A
 * site that loads its docs collection some other way still gets the `noindex`
 * marker and the machine-surface exclusions, but its draft pages are emitted
 * whatever the setting says; the integration warns when that happens.
 */
const DEFAULT_DOCS_PATTERN = ['**/*.{md,mdx}', '!**/log.md', '!**/_meta/**', '!**/_meta.{md,mdx}'];

export function docKittyDocsLoader(options: DocKittyLoaderOptions = {}) {
  const {
    base = 'docs',
    pattern = DEFAULT_DOCS_PATTERN,
    producerScopes,
  } = options;
  if (JSON.stringify([pattern].flat()) !== JSON.stringify(DEFAULT_DOCS_PATTERN)) {
    throw new Error(
      `[dk-loader] a custom "pattern" is not supported (got ${JSON.stringify(pattern)}): the route ` +
        `table is built from the same walk as the default pattern, so a narrowed pattern would ` +
        `rewrite .md links to pages that are never loaded. Omit "pattern"; to leave folders out ` +
        `of the site, set "exclude" on defineDocKittyIntegrations.`,
    );
  }

  let resolvedIds: Map<string, string> | null = null;
  let indexBasename: string[] = [];
  const resolveIds = (): Map<string, string> => {
    if (resolvedIds) return resolvedIds;
    indexBasename = resolveLoaderIndexBasenames(options.indexBasename);
    const absBase = path.resolve(process.cwd(), base);
    const paths = walkMarkdownPaths(absBase);
    const { ids, collisions } = resolveIndexEntries(paths, { indexBasename });
    if (collisions.length) throw new Error(formatRouteCollisions(collisions, { docsDir: base }));
    resolvedIds = ids;
    return ids;
  };

  // Astro rejects empty ids; the bundle root ("") is stored as ROOT_ENTRY_ID.
  const generateId = ({ entry }: { entry: string }) => {
    const id = resolveIds().get(entry) ?? readmeToIndexId(entry, { indexBasename });
    return id || ROOT_ENTRY_ID;
  };
  const inner = glob({ base, pattern, generateId });

  // Excluded folders (ADR-0070). The list is published by the integration, which
  // Astro may evaluate after this module built the loader, so it is read at load
  // time, from the same place the shared walk reads it. With folders excluded the
  // glob gets one negated pattern per folder, so their files are never read or
  // schema-checked, and its watcher ignores them too. With none, `inner` is used
  // unchanged.
  let excludingGlob: { key: string; loader: ReturnType<typeof glob> } | null = null;
  const globFor = () => {
    const excluded = excludedFoldersFor(path.resolve(process.cwd(), base));
    if (excluded.length === 0) return inner;
    const key = JSON.stringify(excluded);
    if (excludingGlob?.key !== key) {
      excludingGlob = {
        key,
        loader: glob({ base, pattern: [...DEFAULT_DOCS_PATTERN, ...excluded.map((folder) => `!${folder}/**`)], generateId }),
      };
    }
    return excludingGlob.loader;
  };

  // Pages that `::gherkin`-include a file re-render when it changes (see
  // `createGherkinTracker`). The state lives here, across this loader's syncs.
  const gherkin = createGherkinTracker();

  // Draft publication (FR-013..FR-016, research R8): the ONE cut every HTML
  // surface inherits. Starlight builds its routes, sidebar and search records
  // from this collection, so an entry that never reaches the store has no page,
  // no sidebar link and no search record.
  //
  // `glob()` keeps its own `name` and `schema` behaviour: only `load` is wrapped.
  // Two places apply the policy, because the store persists between builds:
  //  - `set` on the store handed to `glob()`, which covers every entry it parses,
  //    including the files its dev-server watcher re-reads;
  //  - a sweep after the load, which covers entries `glob()` left alone because
  //    their digest was unchanged since a build that ran with the other value.
  //
  // Per-status required fields (ADR-0088) are checked in the same two places,
  // BEFORE the draft policy, so a draft the site leaves out is still checked, as
  // the standalone gate checks it. During a load every violation is collected and
  // the load fails once, listing them all; a page the dev watcher re-reads after
  // the load fails on its own.
  return {
    ...inner,
    load: async (context: LoaderContext): Promise<void> => {
      const publishDrafts = publishDraftsInForce();
      const { store } = context;
      const checkStatusFields = statusFieldChecker(base, context, producerScopes);
      const violations = new Map<string, string[]>();
      let loading = true;
      const check = (entry: Parameters<typeof store.set>[0]): void => {
        const found = checkStatusFields(entry);
        if (found.length === 0) return;
        if (!loading) throw new Error(formatStatusFieldViolations(found));
        violations.set(entry.id, found);
      };
      await globFor().load({
        ...gherkin.wrap(context),
        store: {
          ...store,
          set: (entry) => {
            check(entry);
            const next = applyDraftPolicy(entry, publishDrafts);
            if (next === null) {
              store.delete(entry.id);
              return false;
            }
            return store.set(next);
          },
        },
      });
      // Entries `glob()` kept from an earlier build: the charter may have changed.
      for (const [, entry] of store.entries()) check(entry);
      loading = false;
      if (violations.size > 0) {
        throw new Error(formatStatusFieldViolations([...violations.values()].flat()));
      }
      for (const [id, entry] of [...store.entries()]) {
        const next = applyDraftPolicy(entry, publishDrafts);
        if (next === entry) continue;
        // `set` ignores an entry whose digest it already holds, so replace it.
        store.delete(id);
        if (next !== null) store.set(next);
      }
    },
  };
}

type LoaderContext = Parameters<ReturnType<typeof glob>['load']>[0];

/**
 * The build's check of `required_fields.when_status` (ADR-0088): for one entry,
 * the problems the charter's per-status rule finds, each prefixed with the page's
 * path. The rule is read once per load, from the charter of the loader's `base`;
 * with no rule declared the checker finds nothing. The verdict is the standalone
 * gate's: the same `missingStatusFields`, and generated pages are exempt, as
 * there (`isGeneratedPage` is the producer registry's `ownerOfPage`).
 */
function statusFieldChecker(
  base: string,
  context: LoaderContext,
  producerScopes?: DocKittyLoaderOptions['producerScopes'],
): (entry: { id: string; data: Record<string, unknown>; filePath?: string }) => string[] {
  // Entry paths come from the Astro config root, so `base` resolves against it:
  // from another working directory the page paths would start with `..`, and the
  // generated-page exemption would not match.
  const projectRoot = fileURLToPath(context.config.root);
  const absBase = path.resolve(projectRoot, base);
  const { whenStatus } = resolveGovernance(absBase, { emitDeprecation: false }).requiredFields;
  if (whenStatus === undefined) return () => [];
  return (entry) => {
    const abs = path.resolve(projectRoot, entry.filePath ?? '');
    const rel = path.relative(absBase, abs).split(path.sep).join('/');
    if (PRODUCER_REGISTRY.ownerOfPage(rel, entry.data, { scopes: producerScopes }) !== undefined) return [];
    const { status, fields } = missingStatusFields(entry.data, whenStatus);
    const where = path.relative(projectRoot, abs).split(path.sep).join('/');
    return fields.map((field) => `${where}: ${statusFieldProblem(field, status)}`);
  };
}

/** One error for every page that misses a field its status requires (ADR-0088). */
function formatStatusFieldViolations(problems: string[]): string {
  return (
    `[dk-charter] ${problems.length} required field(s) missing for the page's doc_status ` +
    `(required_fields.when_status in _meta/charter.yaml):\n` +
    [...problems].sort(compareCodeUnit).map((p) => `  - ${p}`).join('\n')
  );
}

/**
 * Decide what the docs collection keeps of one entry (FR-013, FR-014).
 *
 *  - Not a draft, or the site root: the entry itself, untouched. The root page
 *    is never filtered, so a site always has a home page.
 *  - A draft with drafts NOT published: `null`. The entry is dropped.
 *  - A draft with drafts published: a copy with Starlight's `pagefind: false`,
 *    which keeps the page out of the search index (the page gets no
 *    `data-pagefind-body`). The same entry is returned when that is already set.
 *
 * `doc_status` is read after schema parsing, so an absent status has already
 * taken the schema default `draft`.
 *
 * @internal An internal seam the toolkit's own tests use; not supported API.
 */
export function applyDraftPolicy<T extends { id: string; data: Record<string, unknown> }>(
  entry: T,
  publishDrafts: boolean,
): T | null {
  if (!isDraftEntry(entry)) return entry;
  if (!publishDrafts) return null;
  if (entry.data.pagefind === false) return entry;
  return { ...entry, data: { ...entry.data, pagefind: false } };
}

// ---------------------------------------------------------------------------
// Citation catalog collections (ADR-0018)
//
// `bibliography` and `tools` are content-layer data collections, each loaded
// from a single YAML file via Astro's `file()` loader (which parses YAML and
// keys array items by their `id` field). The toolkit exports a zod schema + a
// loader per collection — mirroring `docKittyDocsSchema()`/`docKittyDocsLoader()`
// — so a consumer wires them into `content.config.ts` in one step.
// ---------------------------------------------------------------------------

/**
 * Bibliography record fields (CSL-JSON-lite subset, ADR-0018). `id`/`title`/`url`
 * are required; the rest are optional. `issued`/`accessed` are coerced to string
 * so an unquoted YAML year (`2017`) or date (`2026-08-24`) survives validation.
 */
export const bibliographyFields = {
  id: z.string(),
  type: z.string().optional(),
  title: z.string(),
  authors: z.array(z.string()).optional(),
  container: z.string().optional(),
  url: z.string(),
  issued: z.coerce.string().optional(),
  accessed: z.coerce.string().optional(),
  note: z.string().optional(),
};

/** Tools record fields (ADR-0018): `id`/`name`/`url` required, `note` optional. */
export const toolsFields = {
  id: z.string(),
  name: z.string(),
  url: z.string(),
  note: z.string().optional(),
};

/**
 * Zod schema for the `bibliography` collection. Pass to
 * `defineCollection({ loader: docKittyBibliographyLoader(), schema: docKittyBibliographySchema() })`.
 */
export function docKittyBibliographySchema() {
  return z.object(bibliographyFields);
}

/** Zod schema for the `tools` collection (see `docKittyBibliographySchema`). */
export function docKittyToolsSchema() {
  return z.object(toolsFields);
}

export interface DocKittyCatalogLoaderOptions {
  /** Path (relative to the site root) to the catalog YAML file. */
  path?: string;
}

/**
 * Content loader for the `bibliography` collection. Reads a single YAML file
 * (default `docs/_meta/bibliography.yaml`, the convention's registry home) and
 * keys entries by their `id` field.
 */
export function docKittyBibliographyLoader(options: DocKittyCatalogLoaderOptions = {}) {
  const { path = 'docs/_meta/bibliography.yaml' } = options;
  return file(path);
}

/** Content loader for the `tools` collection (default `docs/_meta/tools.yaml`). */
export function docKittyToolsLoader(options: DocKittyCatalogLoaderOptions = {}) {
  const { path = 'docs/_meta/tools.yaml' } = options;
  return file(path);
}
