#!/usr/bin/env node
/**
 * Validate a DocKitty tree without a full Astro build.
 * Fast enough for a CI gate.
 *
 * Usage:
 *   node src/scripts/validate-frontmatter.mjs [<root> ...] [--index-basename <a,b>] [--astro-config <path>]
 *                                             [--exclude <folder> ...]
 *   # default root: docs
 *
 * The index names are read from the site's `astro.config.*` next to each root; with
 * none, they are README and a warning says so. `--astro-config <path>` names a
 * config that lives elsewhere (it applies to every root; a missing or unloadable
 * file exits 2).
 *
 * Accepts one OR MORE roots and validates every `.md`/`.mdx` under each, so the
 * same gate covers both `docs/` (the toolkit's own docs) and `example/docs/`
 * (the deliverable site) — a schema/validator change can invalidate either tree.
 *
 * The frontmatter contract is the one declared in `src/lib/schema.ts`
 * (velvet-tiger/common-docs v1.2 + Kitty twists, finalized in ADR-0009): the
 * field shape is validated with the same `zod` primitives the toolkit schema
 * uses (re-derived here as a plain `z.object`, because `schema.ts` pulls
 * Astro/Starlight and cannot run in bare Node), and `gray-matter` parses the
 * frontmatter — no re-implementation of the field contract in ad-hoc string
 * checks. Path-aware rules that `schema.ts` documents but leaves to this
 * standalone gate (strict `doc_status`/`kind` presence, `type` presence by path,
 * `type` agreement against the section-default derived from the `sections.yaml`
 * registry, bundle-root README exemptions) are applied on top. The section
 * default now comes from `<root>/_meta/sections.yaml` (issue #24) — see
 * `loadSectionTypes`/`expectedType` — with the short sub-path subtype table kept
 * in code; a registry-less tree falls back to the frozen section-type map.
 *
 *   - README.md is the section index and (Kitty twist) carries frontmatter.
 *   - The bundle-root README.md is exempt from `type` and may carry okf_version,
 *     but still requires `doc_status` and `kind`.
 *   - log.md is a reserved, frontmatter-free change log — skipped.
 *
 * This module is importable (for the schema/validator parity test): the field
 * schema, the path rules, and the canonical vocabularies are exported, and the
 * CLI runner only executes when the file is invoked directly.
 */
import { readdirSync, statSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { announceIndexNames, resolveSiteIndexBasenames } from './site-index-names.mjs';
import { isExcludedPath, resolveCliExcludes, walkMarkdownPaths } from '../lib/docs-walk.mjs';
import { resolveIcon, unknownIconMessage } from '../lib/sidebar-icons-core.mjs';
import { z } from 'astro/zod';
// Generator stamps (#177): a retired (pre-0.4.0) stamp is a hard error.
import { retiredStampProblem } from '../lib/generator-stamp.mjs';
// Which pages are generated (#330, ADR-0079 D6): the producer registry.
import { PRODUCER_REGISTRY } from '../lib/producers.mjs';
// Single source of truth (#49 IC-02): the canonical vocabulary sets, the
// section→type derivation, the vocabulary resolver, and the index-basename
// detection all live in the fs-free `vocabulary-core.mjs`; the filesystem
// readers (`loadVocabulary`, `loadSectionRegistry` + the lenient `sectionTypes`/
// `sectionSubtypes`) live in `vocabulary-loader.mjs`. This gate imports them and
// keeps NO hand-mirrored twin — the ~700-line duplicate this file used to carry
// is gone; its logic is imported, byte-for-byte, from the one core.
import {
  STATUSES,
  DOC_TYPES,
  KINDS,
  SECTION_TYPE,
  CANONICAL_REQUIRED,
  REQUIRED_FIELD_FLOOR,
  missingStatusFields,
  statusFieldProblem,
  expectedDocType,
  DEFAULT_INDEX_BASENAME,
  isIndexPath,
  isRootIndex,
  detectIndexCollisions,
  formatRouteCollisions,
  identityVocabulary,
  parseVocabulary,
  parseActor,
  isActor,
  normaliseInstant,
  NOT_A_DATE_MESSAGE,
  formatInstant,
  checkOkfVersion,
} from '../lib/vocabulary-core.mjs';
import {
  loadVocabulary,
  loadSectionRegistry,
  sectionTypes,
  sectionSubtypes,
  resolveGovernance,
  resolveSectionRegistryEntries,
} from '../lib/vocabulary-loader.mjs';

// Re-exported so existing importers keep their `validate-frontmatter.mjs` path
// while the definitions stay single-sourced in the core (NFR-001):
//   - `STATUSES` → assert-chrome-artifacts.mjs's `DOC_STATUS_LABELS`;
//   - `expectedType` (the core's `expectedDocType`, aliased) → section-type-parity
//     / deck-validator / section-rename tests, kept until WP03 rewrites them (F12);
//   - `SECTION_TYPE`/`DOC_TYPES`/`KINDS`/`parseVocabulary`/`loadVocabulary`/the
//     index-basename helpers → the parity + example-adopter test suites.
export {
  STATUSES,
  DOC_TYPES,
  KINDS,
  SECTION_TYPE,
  isIndexPath,
  isRootIndex,
  detectIndexCollisions,
  parseVocabulary,
  loadVocabulary,
};
export { expectedDocType as expectedType };

/** The shipped-default identity resolver (no aliases/forbidden) — `Feature` valid. */
export const IDENTITY_VOCAB = identityVocabulary();

// Convention (docs/architecture/metadata-model.md): description is 50–180 chars.
// The upper bound is enforced as an error (a bounded description is the CI
// guardrail that matters); the lower bound is a non-fatal warning so short-but-
// clear one-liners are not padded just to satisfy a counter.
export const DESCRIPTION_MAX = 180;
export const DESCRIPTION_SOFT_MIN = 50;

/**
 * Is this page machine-generated by one of doc-kitty's codegen pipelines?
 *
 * The producer registry (`../lib/producers.mjs`, #330, ADR-0079 D6) answers: a
 * page is generated when it is inside an ownership producer's scope AND carries
 * that producer's versioned stamp (`<producer>/<version>`). A stamp alone never
 * exempts a page, so an authored page cannot opt out of the contract by claiming
 * one. Today's producers:
 *   - Gherkin (`doc-kitty-gherkin/…`): a whole section, configurable
 *     (`gherkin.section`). This gate does not evaluate the site config, so the
 *     scope is any one top-level section unless `producerScopes` names the resolved
 *     one. A root page is never in it. The unversioned pre-0.3 stamp is retired
 *     (#210) and fails {@link validate}.
 *   - glossary: a `kind: Glossary`/`kind: Hub` page under the top-level
 *     `glossary/` segment. Its codegen (M4, ADR-0026) writes a stamp, but the
 *     path rule alone is its recognition, as before the registry; the AUTHORED
 *     `glossary-demo/` pages are held to the full contract.
 *   - the scaffold stamp is provenance only and never makes a page generated.
 *
 * @param {string} relPath POSIX path relative to the docs root.
 * @param {Record<string, unknown>} data Parsed frontmatter.
 * @param {{ producerScopes?: Record<string, import('../lib/producers.mjs').OwnershipScope | undefined> }} [options]
 *   `producerScopes`: resolved scopes per producer id, narrowing the registry's defaults.
 * @returns {boolean}
 */
export function isGeneratedPage(relPath, data, options = {}) {
  return PRODUCER_REGISTRY.ownerOfPage(relPath, data, { scopes: options.producerScopes }) !== undefined;
}

// Instants and stamps (#177): the same shared parser as `docKittyFields` in
// schema.ts, so the two twins accept and reject identically (NFR-002).
const instantDate = z.preprocess((v) => normaliseInstant(v)?.date ?? v, z.date({ message: NOT_A_DATE_MESSAGE }));
const stampAt = z
  .preprocess((v) => (v instanceof Date ? formatInstant(v) : v), z.string({ message: NOT_A_DATE_MESSAGE }))
  .refine((s) => normaliseInstant(s) !== null, { message: NOT_A_DATE_MESSAGE });
const stamp = z.object({ by: z.string(), at: stampAt });

// A `related` entry: a bare slug or `{ ref, note? }` (ADR-0009). Ref integrity
// is check-links.mjs's job; this only shapes the entries. An object without
// `ref` fails both arms of the union — a real error.
const relatedRef = z.union([
  z.string(),
  z.object({ ref: z.string(), note: z.string().optional() }),
]);

const externalReference = z.union([
  z.object({ url: z.string(), title: z.string(), note: z.string().optional() }),
  z.object({ type: z.string(), id: z.string() }),
]);

// A `tom_classification` entry: a bare measure id or `{ measure, scope?, note? }`
// (ADR-0080). The key is lowercase only; a case variant warns (see `validate()`).
const tomClassificationRef = z.union([
  z.string().min(1),
  z.object({
    measure: z.string().min(1),
    scope: z.enum(['system', 'organisation']).optional(),
    note: z.string().optional(),
  })
    // Strict: an unknown key such as `scop` is an error, so a typo never
    // silently falls back to the default scope.
    .strict(),
]);

/** The one spelling of the TOM classification key (ADR-0080 option D: no alias). */
const TOM_KEY = 'tom_classification';

// Field contract, re-derived from `docKittyFields` in src/lib/schema.ts using
// the same zod primitives. This gate owns strict PRESENCE (schema.ts's own
// comment delegates to it), but presence is no longer baked into the zod SHAPE:
// the charter's required-field policy (C-005/FR-006) can relax any canonical
// field EXCEPT the `title` floor, so requiredness is enforced imperatively in
// `validate()` against the resolved `requiredFields` set instead. This schema
// therefore validates SHAPE ONLY (a present field's type/bounds); the four
// canonical-required fields are `.optional()` here and their presence is checked
// against the policy below. `.passthrough()` tolerates forward-compatible keys.
//
// `doc_status` is likewise an OPEN string here (charter-aware, extend-only,
// C-004/FR-005): the LEGAL set is `resolveGovernance(docsRoot).legalStatuses`
// (canonical ∪ charter-added), consulted in `validate()` where a value outside
// it WARNS (parity with `kind`), never fails. The former `z.enum(STATUSES)`
// hard-rejected any added or unknown status — replaced to keep the warn-not-fail
// posture and let a charter extend the lifecycle (mirrors schema.ts's twin).
export const frontmatterSchema = z
  .object({
    title: z.string().min(1, 'must be a non-empty string').optional(),
    description: z
      .string()
      .min(1, 'must be a non-empty string')
      .max(DESCRIPTION_MAX, `must be at most ${DESCRIPTION_MAX} characters`)
      .optional(),
    doc_status: z.string().min(1, 'must be a non-empty string').optional(),
    updated: instantDate.optional(),
    // Open vocabulary: an unknown `type` is an advisory warning (below), not a
    // schema error — matching the site schema's graceful-degradation posture
    // (ADR-0004, metadata-model.md).
    type: z.string().optional(),
    // `kind` is REQUIRED (#219, ADR-0065): its presence is enforced below through
    // the charter-tunable `requiredFields` set, like `doc_status` and `updated`,
    // so a charter may relax it. When present it must be a non-empty string.
    kind: z.string().min(1, 'must be a non-empty string').optional(),
    okf_version: z.union([z.string(), z.number()]).optional(),
    authors: z.array(z.string()).optional(),
    related: z.array(relatedRef).optional(),
    external_references: z.array(externalReference).optional(),
    // TOM classification (ADR-0080), mirrored from `docKittyFields`. Ids are
    // resolved by validate-catalog.mjs, not here; this gate only shapes entries.
    tom_classification: z.array(tomClassificationRef).optional(),
    audience: z
      .array(z.object({ profile: z.string(), guidance_text: z.string() }))
      .optional(),
    moscow: z
      .object({
        level: z.enum(['Must', 'Should', 'Could', "Won't"]),
        rationale: z.string(),
      })
      .optional(),
    hero_image: z.object({ src: z.string(), alt: z.string() }).optional(),
    social_thumb: z
      .union([z.object({ src: z.string(), alt: z.string() }), z.string()])
      .optional(),
    tags: z.array(z.string()).optional(),
    resource: z.string().optional(),
    // The rest of `sidebar` is Starlight's schema's, in the build. Mirrors `docKittyFields`.
    sidebar: z.object({ icon: z.string().optional() }).passthrough().optional(),
    generated: stamp.extend({ content_hash: z.string().optional() }).optional(),
    verified: z
      .preprocess((v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? [v] : v), z.array(stamp))
      .optional(),
    sources: z
      .array(z.object({ resource: z.string(), title: z.string() }))
      .optional(),
    stale_after: instantDate.optional(),
    // Glossary page-local fields (ADR-0028, M4) — mirrored from `docKittyFields`
    // so the standalone gate and the site schema stay in parity. Both optional
    // and additive: a page with neither validates exactly as before (NFR-002).
    glossary_context: z.string().optional(),
    glossary_autolink: z.boolean().optional(),
    schematic_path: z.string().optional(),
    // The hub's sidebar child cap (#341), mirrored from `docKittyFields`.
    sidebar_child_cap: z.number().int('must be a positive whole number').positive('must be a positive whole number').optional(),
    hub_page_size: z.number().int('must be a positive whole number').positive('must be a positive whole number').optional(),
    agent: z
      .object({
        discoverable: z.boolean().optional(),
        priority: z.number().min(0).max(1).optional(),
        keywords: z.array(z.string()).optional(),
      })
      .optional(),
  })
  .passthrough();

// Not the docs-page walk (lib/docs-walk.mjs): this gate validates every authored
// Markdown file, including the `_meta` registry's (ADR-0050), but skips dot
// entries like `.git`, as the shared walk does.
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.mdx?$/i.test(name)) out.push(full);
  }
  return out;
}

// `SECTION_TYPE` (the frozen fallback map) and `expectedType` (the core's
// `expectedDocType`, aliased) are imported + re-exported at the top of this file:
// there is no twin here any more, so the bare-Node gate and the Astro-side
// toolkit derive `type` from the ONE core (NFR-001). Behavior is unchanged
// (DISCIPLINED_REFACTORING) — the deleted copies were byte-identical.

/**
 * Read `<docsRoot>/_meta/sections.yaml` and return its `id → type` map, or
 * `null` when no registry is present (graceful fallback). Delegates to the shared
 * LENIENT filesystem reader `loadSectionRegistry` (`vocabulary-loader.mjs`), which
 * reproduces this gate's original skip-malformed / null-on-non-array posture, then
 * projects it with `sectionTypes`. The `try/catch → null` preserves the gate's
 * prior graceful fallback on an unreadable/unparseable registry (the strict,
 * fail-loud authored-registry validation lives in `sections.ts`, on the build
 * path). Only entries that declare a string `type` appear. Signature unchanged
 * (`example-adopter.test.ts` imports it).
 */
export function loadSectionTypes(docsRoot) {
  let registry;
  try {
    registry = loadSectionRegistry(docsRoot);
  } catch {
    return null; // unreadable/unparseable registry → graceful fallback (as before)
  }
  return registry ? sectionTypes(registry) : null;
}

/**
 * Read `<docsRoot>/_meta/sections.yaml` and return its `id → subtypes[]` map, or
 * `null` when no registry is present. The subtypes twin of {@link loadSectionTypes}
 * (E-02, FR-005, D-03), delegating to the same shared lenient reader.
 */
export function loadSectionSubtypes(docsRoot) {
  let registry;
  try {
    registry = loadSectionRegistry(docsRoot);
  } catch {
    return null;
  }
  return registry ? sectionSubtypes(registry) : null;
}

// The vocabulary resolver (`makeAxisResolver`/`parseVocabulary`/`loadVocabulary`)
// and `IDENTITY_VOCAB` are single-sourced in `vocabulary-core.mjs` /
// `vocabulary-loader.mjs` and imported/re-exported at the top — the hand-mirrored
// twin this file used to carry (and the NFR-004 parity test that guarded it) is
// retired now that both sides resolve through the one implementation.

const INSTANT_FIELDS = ['updated', 'stale_after'];

/**
 * Advisories on instant-valued fields: a non-UTC offset anywhere, a date-only
 * `updated` (#177).
 *
 * @param {Record<string, any>} data
 * @returns {string[]}
 */
function instantAdvisories(data) {
  const out = [];
  const stamps = [data.generated, ...[data.verified].flat()];
  const instants = [
    ...INSTANT_FIELDS.map((f) => [f, data[f]]),
    ...stamps.map((st) => ['stamp `at`', st?.at]),
  ];
  for (const [field, value] of instants) {
    const parsed = normaliseInstant(value);
    if (parsed?.nonUtc) out.push(`\`${field}: ${value}\` is not UTC; write the instant with a \`Z\` offset`);
    if (parsed?.noZone) out.push(`\`${field}: ${value}\` has no zone (read as UTC); write the instant with a \`Z\` offset`);
    if (parsed?.rolledOver) {
      out.push(`\`${field}: ${value}\` is not a real calendar date; read as ${formatInstant(parsed.date)}`);
    }
    if (parsed?.nonIso) out.push(`\`${field}: ${value}\` is not ISO-8601 (accepted as written); use YYYY-MM-DDTHH:MM:SSZ`);
    if (field === 'updated' && parsed?.dateOnly) {
      out.push(`\`updated: ${value}\` is date-only; use a UTC instant (YYYY-MM-DDTHH:MM:SSZ)`);
    }
  }
  return out;
}

/**
 * The OKF advisory warnings (#177, NFR-004): never problems, so the exit code is
 * untouched. Date-only `updated`, an email author, a non-UTC offset, a
 * `generated.by` that is not an actor, a missing or non-`"0.2"` `okf_version`.
 *
 * @param {string} relPath
 * @param {Record<string, any>} data
 * @param {import('../lib/vocabulary-core.mjs').IndexBasenameOption} indexBasename
 * @returns {string[]}
 */
function okfAdvisories(relPath, data, indexBasename) {
  const out = instantAdvisories(data);
  for (const author of Array.isArray(data.authors) ? data.authors : []) {
    const actor = parseActor(author);
    if (actor?.kind === 'email') {
      out.push(`\`authors: ${author}\` is an email address; use \`human:${actor.id}\``);
    }
  }
  const by = data.generated?.by;
  if (by !== undefined && !isActor(by)) {
    out.push(`\`generated.by: ${by}\` is not an actor (human:<id>, process:<id> or <name>/<version>)`);
  }
  const versionWarning = checkOkfVersion(data.okf_version);
  if (versionWarning) out.push(versionWarning);
  if (data.okf_version === undefined && isIndexPath(relPath, indexBasename)) {
    out.push('index file is missing `okf_version` (expected "0.2")');
  }
  return out;
}

/**
 * YAML turns a bare `2026-10-18` into a `Date`, losing the date-only form. Put the
 * original scalar back (from the raw frontmatter text) so the date-only advisory
 * can see it. Quoted values are already strings and are left alone.
 *
 * @param {Record<string, any>} data
 * @param {string} frontmatterText
 */
function restoreDateOnlyScalars(data, frontmatterText) {
  for (const field of INSTANT_FIELDS) {
    if (!(data[field] instanceof Date)) continue;
    const m = new RegExp(`^${field}:[ \\t]*(\\d{4}-\\d{2}-\\d{2})[ \\t]*(?:#.*)?$`, 'm').exec(frontmatterText);
    if (m) data[field] = m[1];
  }
}

/**
 * The shared attribute-field requiredness of the Persona (ADR-0019) and Role
 * (ADR-0085) kinds: `role` is a non-empty string, and each named list field is a
 * non-empty list of non-empty strings. `label` names the kind in the message.
 *
 * @param {Record<string, unknown>} data
 * @param {string} label
 * @param {string[]} listFields
 * @param {string[]} problems collects the messages
 */
function requireAttributeFields(data, label, listFields, problems) {
  if (typeof data.role !== 'string' || data.role.trim().length === 0) {
    problems.push(`\`role\`: ${label} requires a non-empty string`);
  }
  for (const field of listFields) {
    const value = data[field];
    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      !value.every((item) => typeof item === 'string' && item.trim().length > 0)
    ) {
      problems.push(`\`${field}\`: ${label} requires a non-empty list of non-empty strings`);
    }
  }
}

/**
 * Validate one file's parsed frontmatter.
 *
 * `typesBySection` is the registry-derived section-default `type` map (issue #24)
 * used to derive the expected `type`; it defaults to the frozen
 * {@link SECTION_TYPE} so a caller with no registry (and the parity test, which
 * calls `validate(relPath, data)`) still validates against the section defaults.
 *
 * `vocab` is the vocabulary override resolver (#40); it defaults to
 * {@link IDENTITY_VOCAB} so a caller with no `_meta/vocabulary.yaml` (and the
 * existing tests) behaves exactly as before. The resolver is applied to the
 * EFFECTIVE `type` — whether authored or section-derived — in the contract order
 * derive-if-absent → resolve (alias then forbidden) → validate.
 *
 * `options.indexBasename` is the configured section-index basename(s)
 * (FR-001/FR-002/D-01/D-02); defaults to `DEFAULT_INDEX_BASENAME` (`README`
 * only), so the root-index exemption below is byte-identical to today
 * (NFR-003). `options.subtypesBySection` is the registry `id → subtypes[]` map
 * (E-02/FR-005/D-03), consulted by `expectedType` ahead of the built-in
 * sub-path table. `options.knownSectionIds` is the FULL registered-id set
 * (US2-AS5) — when supplied (a real registry was loaded) and the page's
 * section is not in it, a warning is surfaced naming the unregistered id.
 *
 * `options.legalStatuses` is the resolved legal `doc_status` set (canonical ∪
 * charter-added, C-004/FR-005); a value outside it WARNS, never fails.
 * `options.requiredFields` is the resolved required-field set (C-005/FR-006); a
 * missing member is a hard problem, and the `title` floor is always required.
 * `options.whenStatus` is the charter's `required_fields.when_status` (ADR-0088):
 * a page with a named status that lacks a listed field is a hard problem.
 * `options.producerScopes` narrows the producer registry's ownership scopes
 * (see {@link isGeneratedPage}).
 * Both default to the shipped canonical behavior, so `validate(relPath, data)`
 * (the parity tests' 2-arg form) enforces exactly the pre-charter contract
 * except that an unknown status now warns instead of failing.
 *
 * @returns {{problems: string[], warnings: string[], effective: string | null | undefined}}
 *   `effective` is the resolved effective `type`: a string, `null` for a
 *   deterministically-untyped page (orphan/root with no derivation), or
 *   `undefined` for a `type`-exempt page (bundle-root index / generated page).
 */
export function validate(
  relPath,
  data,
  typesBySection = SECTION_TYPE,
  vocab = IDENTITY_VOCAB,
  options = {},
) {
  const {
    indexBasename = DEFAULT_INDEX_BASENAME,
    subtypesBySection,
    knownSectionIds,
    // Charter-resolved enforcement policy (WP03/IC-03). Both default to the
    // shipped canonical behavior so every existing caller (and the parity tests
    // that call `validate(relPath, data)`) validates exactly as before:
    //   • `legalStatuses` — the legal `doc_status` set (canonical ∪ charter-added,
    //     C-004/FR-005); a value outside it WARNS, never fails (parity with `kind`).
    //   • `requiredFields` — the required-field set (C-005/FR-006). The charter may
    //     relax any canonical field EXCEPT the `title` floor (always enforced).
    legalStatuses = STATUSES,
    requiredFields = CANONICAL_REQUIRED,
    //   • `whenStatus` — per-status required fields (ADR-0088,
    //     `required_fields.when_status`). Absent by default: no extra rule.
    whenStatus,
    // Resolved ownership scopes per producer id (#330), narrowing the registry's
    // defaults: a caller that knows `gherkin.section` passes it here.
    producerScopes,
  } = options;
  const problems = [];
  const warnings = [];
  const isRootReadme = isRootIndex(relPath, indexBasename);

  // Generated pages (M4/ADR-0026 glossary, ADR-0046 Gherkin feature pages): the
  // codegen pipelines write real Markdown into the docs tree. They are
  // MACHINE-GENERATED pages that carry minimal frontmatter and, deliberately, no
  // authored `updated` timestamp or path-`type` — a fabricated date would break
  // the deterministic, byte-identical re-generation both pipelines pin. So they
  // are exempt from the authored-metadata presence rules here, exactly as the
  // bundle-root README and `log.md` are exempt above. This is the standalone
  // gate's job (the build schema is already lenient on both fields). Recognition
  // is {@link isGeneratedPage}: the producer registry (a producer's stamp inside
  // its scope, or the glossary path rule). The `updated` exemption applies only when the page does NOT supply
  // one — a generated feature page whose `@dk:updated=` tag supplied a value is
  // held to the normal `updated` shape check.
  const isGenerated = isGeneratedPage(relPath, data, { producerScopes });
  // A retired (pre-0.4.0) stamp is a hard error naming the fix, never a silent
  // loss of the generated-page exemptions (#210).
  const retired = retiredStampProblem(data?.generated);
  if (retired) problems.push(retired);
  const updatedExempt =
    isGenerated && (data.updated === undefined || data.updated === null || data.updated === '');

  const result = frontmatterSchema.safeParse(data);
  if (!result.success) {
    for (const issue of result.error.issues) {
      // Generated pages without an `updated` carry none by design — skip that issue.
      if (updatedExempt && issue.path[0] === 'updated') continue;
      // A retired stamp is already reported once, by name; skip its `at` issue.
      if (retired && issue.path.join('.') === 'generated.at') continue;
      const where = issue.path.length ? `\`${issue.path.join('.')}\`: ` : '';
      problems.push(`${where}${issue.message}`);
    }
  }

  // A case variant of the TOM key (`TOM_classification`, …) is not the field: the
  // build drops it like any undeclared key. Say so, as a warning (ADR-0080, C-001).
  for (const key of Object.keys(data ?? {})) {
    if (key !== TOM_KEY && key.toLowerCase() === TOM_KEY) {
      warnings.push(`unknown key \`${key}\`: did you mean \`${TOM_KEY}\`?`);
    }
  }

  // Required-field PRESENCE (C-005/FR-006). The zod shape above validates a
  // present field; requiredness is charter-tunable and therefore enforced here
  // against the resolved `requiredFields` set, unioned with the immovable
  // `title` floor (a charter can never relax it — WP01's `parseRequiredFields`
  // rejects that at parse time, but the union is a defence in depth here too).
  // Exemptions match the pre-charter gate exactly: generated pages (glossary,
  // Gherkin — see `isGeneratedPage`) that carry no `updated` (a fabricated date
  // would break byte-identical re-generation) are not required to supply one; the
  // bundle-root README is `type`-exempt (handled below) but keeps its other
  // required fields.
  const requiredSet = new Set([...requiredFields, ...REQUIRED_FIELD_FLOOR]);
  for (const field of requiredSet) {
    if (updatedExempt && field === 'updated') continue;
    const value = data[field];
    if (value === undefined || value === null || value === '') {
      problems.push(`\`${field}\`: required`);
    }
  }

  // Per-status required fields (ADR-0088): a page whose `doc_status` the charter
  // names under `required_fields.when_status` must carry those fields. The build
  // runs the same `missingStatusFields` on the same pages (docKittyDocsLoader), so
  // the two arms agree. Generated pages are exempt, as from the other authored-
  // metadata rules: their frontmatter is written by a producer, so an author
  // cannot add a human `verified` stamp to them (glossary pages are `active`).
  if (!isGenerated) {
    const { status, fields } = missingStatusFields(data ?? {}, whenStatus);
    for (const field of fields) problems.push(statusFieldProblem(field, status));
  }

  // `doc_status` legality (C-004/FR-005): a value outside the resolved legal set
  // (canonical ∪ charter-added) is an advisory WARNING — parity with the open
  // `kind` axis below — never a hard failure. The former `z.enum(STATUSES)`
  // hard-rejected it; the warn-not-fail posture (spec C-001) is retained.
  if (
    typeof data.doc_status === 'string' &&
    data.doc_status.length > 0 &&
    !legalStatuses.includes(data.doc_status)
  ) {
    warnings.push(
      `\`doc_status: ${data.doc_status}\` is not in the legal set (${legalStatuses.join(', ')})`,
    );
  }

  // Path-aware `type` rules (schema.ts documents but leaves them to this gate),
  // now OPTIONAL + section-DERIVED + vocabulary-OVERRIDABLE (#38/#40). Contract
  // order: derive-if-absent → resolve (alias then forbidden) → validate.
  //   • `type` is optional. Absent → derive from the section registry (fills ONLY
  //     the absent case). Authored → the authored value wins.
  //   • The vocabulary override (#40) resolves the EFFECTIVE value — authored OR
  //     derived — so a forbidden term fails and an aliased term is neutralized on
  //     both paths (FR-004/FR-005).
  //   • A mismatch between an authored `type` and the derived expectation stays an
  //     ADVISORY `warnings[]` entry (authored wins, FR-003), never a hard problem.
  //   • When derivation yields nothing (root/orphan, no registered section), the
  //     page is accepted as deterministically UNTYPED (`effective === null`) — no
  //     crash, no fabricated type (US1 AS-3; documented in ADR-0004).
  //
  // `effective` is the resolved effective `type`; it stays `undefined` for a
  // `type`-exempt page (bundle-root README / generated page).
  let effective;
  if (isRootReadme || isGenerated) {
    // Generated pages carry no path-`type` (no authored section); the bundle-root
    // README is exempt from `type` too. Neither warns on its absence.
    if (isRootReadme && 'type' in data) {
      warnings.push('bundle-root README should not carry `type`');
    }
  } else {
    // US2-AS5: a real registry was supplied (`knownSectionIds`) but this
    // page's section isn't registered at all — the documented "renamed to an
    // unregistered id" condition, surfaced as a warning (never a silent
    // mis-type, never a hard failure). Distinct from the ordinary orphan case
    // (no registry at all / a registry-less frozen fallback), which stays
    // silent, matching AS-3.
    const section = relPath.split('/')[0];
    if (knownSectionIds && !knownSectionIds.has(section)) {
      warnings.push(
        `section "${section}" (from "${relPath}") is not registered in sections.yaml — ` +
          `falling back to the documented default (untyped); if this is a renamed section, ` +
          `add a registry entry for "${section}"`,
      );
    }
    const authored = 'type' in data ? data.type : undefined;
    const derived = expectedDocType(relPath, typesBySection, subtypesBySection); // may be null (orphan)
    // The effective source: authored wins, else the derived value (null → untyped).
    const source = authored !== undefined ? authored : derived ?? undefined;
    const resolved = vocab.resolveType(source);
    effective = resolved.effective ?? null;

    if (resolved.forbidden) {
      // Forbidden by the vocabulary override — a hard problem naming the override
      // and, when an alias supplies one, the allowed replacement (FR-005).
      const raw = resolved.aliasedFrom ?? source;
      const replacement = resolved.effective ? ` — use \`${resolved.effective}\` instead` : '';
      problems.push(`\`type: ${raw}\` is forbidden by the vocabulary override${replacement}`);
    } else if (authored !== undefined) {
      // An authored value present: canonical-set + mismatch-vs-derived advisories,
      // computed on the RESOLVED values so the override is honored on both sides.
      const effAuthored = resolved.effective;
      if (effAuthored !== undefined && !DOC_TYPES.includes(effAuthored)) {
        // Open vocabulary: an unknown `type` degrades to an advisory warning.
        warnings.push(`\`type: ${effAuthored}\` is not in the canonical set (${DOC_TYPES.join(', ')})`);
      } else if (derived != null) {
        const effDerived = vocab.resolveType(derived).effective;
        if (effAuthored !== effDerived) {
          warnings.push(`\`type: ${effAuthored}\` but path suggests \`${effDerived}\``);
        }
      }
    }
    // Authored absent: the derived (or null) value is accepted silently — no
    // "missing required `type`" problem (the #38 relaxation).
  }

  // `kind` is required (enforced by `requiredFields` above); an unknown value is a
  // non-fatal, observably-printed warning (open vocabulary, ADR-0009).
  if (typeof data.kind === 'string' && data.kind.length > 0 && !KINDS.includes(data.kind)) {
    warnings.push(`\`kind: ${data.kind}\` is not in the canonical set (${KINDS.join(', ')})`);
  }

  // FR-022 / ADR-0021 D1: a `kind: Presentation` page MUST live under
  // `presentations/`. This is the path+kind invariant the out-of-frame deck
  // route override depends on — a `Presentation` filed anywhere else would be a
  // silent in-frame render (the route only shadows `/presentations/*`), so it is
  // a BLOCKING error, not a warning. The check keys off the first path segment,
  // mirroring `sectionOf`; the bundle-root README (no slash) can never match.
  if (data.kind === 'Presentation' && relPath.split('/')[0] !== 'presentations') {
    problems.push(
      '`kind: Presentation` must live under `presentations/` (ADR-0021 path+kind invariant, FR-022)',
    );
  }

  // Kind-aware requiredness for `kind: Persona` (ADR-0019). The build zod schema
  // stays lenient — these three persona-attribute fields are optional there — so
  // requiredness lives HERE, the one place that already owns contextual presence
  // rules (parity discipline, mirroring the strict `type`/`doc_status` handling
  // above). `role` is a non-empty string; `goals`/`responsibilities` are non-empty
  // string arrays. Enforced regardless of `doc_status`, so a draft persona is held
  // to the same identity contract as a published one.
  if (data.kind === 'Persona') {
    requireAttributeFields(data, 'persona', ['goals', 'responsibilities'], problems);
  }

  // Kind-aware requiredness for `kind: Role` (ADR-0085): an accountable function
  // names its role and its duties. `goals` is a reader's attribute and stays
  // optional here. Same gate-only strict layer as Persona; the build stays lenient.
  if (data.kind === 'Role') {
    requireAttributeFields(data, 'role', ['responsibilities'], problems);
  }

  // FR-027: an unknown sidebar icon fails, as it fails the build, through the same resolver.
  const icon = data.sidebar?.icon;
  if (typeof icon === 'string' && !resolveIcon(icon)) problems.push(unknownIconMessage(relPath, icon));

  // Soft lower bound on description length (non-fatal).
  if (typeof data.description === 'string') {
    const len = data.description.trim().length;
    if (len > 0 && len < DESCRIPTION_SOFT_MIN) {
      warnings.push(
        `description is ${len} chars; convention suggests ${DESCRIPTION_SOFT_MIN}–${DESCRIPTION_MAX}`,
      );
    }
  }

  warnings.push(...okfAdvisories(relPath, data, indexBasename));

  return { problems, warnings, effective };
}

/**
 * Parse `--index-basename README,index` off argv into the option shape
 * `validate()`/`isRootIndex` accept, plus the remaining positional roots.
 * Absent → `undefined`: the names then come from the site's `astro.config.*`, or
 * `README` only when it has none (FR-007, NFR-003).
 */
function parseCliArgs(argv) {
  const args = argv.slice(2);
  const flagIdx = args.indexOf('--index-basename');
  let indexBasename;
  let roots = args;
  if (flagIdx !== -1) {
    const value = args[flagIdx + 1];
    indexBasename = value ? value.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    roots = [...args.slice(0, flagIdx), ...args.slice(flagIdx + 2)];
  }
  let astroConfig;
  const configIdx = roots.indexOf('--astro-config');
  if (configIdx !== -1) {
    astroConfig = roots[configIdx + 1];
    roots = [...roots.slice(0, configIdx), ...roots.slice(configIdx + 2)];
  }
  // `--exclude <folder>` (repeatable): a folder of non-page files under a root,
  // such as the changelog fragments (ADR-0072), that is not validated.
  const exclude = [];
  for (let i = roots.indexOf('--exclude'); i !== -1; i = roots.indexOf('--exclude')) {
    const value = roots[i + 1];
    if (value === undefined || value.startsWith('--')) {
      console.error('✖ --exclude needs a value: --exclude <folder>');
      process.exit(2);
    }
    exclude.push(value);
    roots = [...roots.slice(0, i), ...roots.slice(i + 2)];
  }
  return { roots, indexBasename, astroConfig, exclude };
}

/** CLI entry point: validate every `.md`/`.mdx` under each given root. */
export function run(argv) {
  const { roots: parsedRoots, indexBasename: flagIndexBasename, astroConfig, exclude } = parseCliArgs(argv);
  const roots = parsedRoots.length === 0 ? ['docs'] : parsedRoots;
  let cliExcludes;
  try {
    cliExcludes = resolveCliExcludes(roots, exclude);
  } catch (err) {
    console.error(`✖ ${err.message}`);
    process.exit(2);
  }

  let failures = 0;
  let warned = 0;
  let total = 0;

  for (const root of roots) {
    let files;
    try {
      files = walk(root);
    } catch (err) {
      console.error(`✖ cannot read docs dir "${root}": ${err.message}`);
      process.exit(2);
    }

    // Index names for THIS root: the site config's (FR-007); the flag must agree
    // with it (FR-008). A site with no config gets the flag, else `README`.
    let indexBasename;
    let excluded;
    try {
      const resolved = resolveSiteIndexBasenames(root, {
        flag: flagIndexBasename,
        configPath: astroConfig,
        tool: 'dk-validate-frontmatter',
      });
      announceIndexNames(resolved);
      indexBasename = resolved.names;
      excluded = resolved.exclude;
    } catch (err) {
      console.error(`✖ ${err.message}`);
      process.exit(2);
    }
    // Folders the site leaves out of the build (ADR-0070) are not published, so
    // they are not validated either.
    if (excluded.length) {
      files = files.filter((f) => !isExcludedPath(relative(root, f).split('\\').join('/'), excluded));
    }
    // Folders named with --exclude hold files that are not pages.
    const skipped = cliExcludes.get(root) ?? [];
    if (skipped.length) {
      files = files.filter((f) => !isExcludedPath(relative(root, f).split(sep).join('/'), skipped));
    }
    total += files.length;

    // Charter-resolved enforcement policy for THIS root (WP03/IC-03): the legal
    // `doc_status` set (canonical ∪ charter-added) and the required-field policy
    // come from `resolveGovernance`, consuming `<root>/_meta/charter.yaml` (per-
    // axis precedence over the legacy files, WP02). A MALFORMED charter is a HARD
    // gate failure (C-006/FR-010) — never silently ignored, never partially
    // applied — so the throw is caught and reported, and this root is skipped
    // (the run still exits non-zero at the end). `emitDeprecation: false` keeps
    // the gate quiet about legacy-file migration (the build path owns that nudge);
    // the gate's job here is enforcement, not the once-per-build notice.
    let governance;
    try {
      governance = resolveGovernance(root, { emitDeprecation: false });
    } catch (err) {
      console.error(`✖ ${root}: ${err.message}`);
      failures++;
      continue;
    }
    const legalStatuses = governance.legalStatuses;
    const requiredFields = governance.requiredFields.required;
    const whenStatus = governance.requiredFields.whenStatus;

    // Section-default `type` authority for THIS root: the registry when present,
    // else the frozen fallback so a registry-less tree still validates (issue #24).
    const registryTypes = loadSectionTypes(root);
    const typesBySection = registryTypes ?? SECTION_TYPE;
    // Registry `subtypes` (E-02/FR-005) for THIS root — `undefined` when no
    // registry is present.
    const subtypesBySection = loadSectionSubtypes(root) ?? undefined;
    // NOTE (US2-AS5): `validate()`'s `knownSectionIds` option DELIBERATELY is
    // NOT wired into this default CLI run. doc-kitty's own corpus and the
    // example both carry real, LONG-STANDING unregistered top-level folders
    // (`ops`, `glossary-demo`, …) that ADR-0004 explicitly tolerates — this
    // gate cannot distinguish "unregistered by design" from "renamed and
    // forgot to register", so wiring it here would manufacture a false-positive
    // warning on every existing gate run (an NFR-003 regression in spirit, even
    // though it would not fail the gate). The capability is real and tested
    // (`section-rename.test.ts`, `validate()`'s `knownSectionIds` option) for a
    // caller that DOES have that positive signal (e.g. a scoped rename check).
    // Vocabulary override for THIS root (#40 / #99): the CHARTER-aware `type`/
    // `kind` resolvers come from the SAME `resolveGovernance(root)` object
    // computed above (per-axis charter→legacy→default precedence), NOT a second
    // legacy-only `loadVocabulary(root)` call. This closes the gate's gap: a
    // term forbidden ONLY in `_meta/charter.yaml` (no legacy `_meta/vocabulary.yaml`)
    // is now enforced by this standalone gate, matching how `doc_status` and the
    // required-field policy already resolve. The verdict routing in `validate()`
    // is unchanged — only the SOURCE of the resolver moves (legacy → charter-aware).
    const vocab = { resolveType: governance.resolveType, resolveKind: governance.resolveKind };

    // FR-027: a section's icon, from whichever registry governs this root.
    for (const { id, icon } of resolveSectionRegistryEntries(root) ?? []) {
      if (icon !== undefined && !resolveIcon(icon)) {
        console.error(`✖ ${root}: ${unknownIconMessage(`section "${id}"`, icon)}`);
        failures++;
      }
    }

    const rels = files.map((f) => relative(root, f).split('\\').join('/'));

    // FR-004: two files served at one address are an error, as in the build. Fed from the
    // shared walk (`docs-walk.mjs`), so this gate and the loader see the same paths (dot-names,
    // `log.md` excluded); the frontmatter checks below keep this gate's own wider walk.
    const collisions = detectIndexCollisions(walkMarkdownPaths(resolve(root)), indexBasename);
    if (collisions.length) {
      console.error(`✖ ${formatRouteCollisions(collisions, { docsDir: root })}`);
      failures++;
    }

    for (const file of files) {
      const rel = relative(root, file).split('\\').join('/');
      if (/(^|\/)log\.md$/i.test(rel)) continue; // reserved, frontmatter-free

      const raw = readFileSync(file, 'utf8');
      let parsed;
      try {
        parsed = matter(raw);
      } catch (err) {
        console.error(`✖ ${relative('.', file)}: unparseable frontmatter — ${err.message}`);
        failures++;
        continue;
      }
      const fm = parsed.data ?? {};
      restoreDateOnlyScalars(fm, parsed.matter ?? '');
      const { problems, warnings } = validate(rel, fm, typesBySection, vocab, {
        indexBasename,
        subtypesBySection,
        legalStatuses,
        requiredFields,
        whenStatus,
      });
      if (problems.length) {
        failures++;
        console.error(`✖ ${relative('.', file)}`);
        for (const p of problems) console.error(`    - ${p}`);
      }
      for (const w of warnings) {
        warned++;
        console.warn(`⚠ ${relative('.', file)}: ${w}`);
      }
    }
  }

  if (failures) {
    console.error(`\n${failures} file(s) failed validation${warned ? `, ${warned} warning(s)` : ''}.`);
    process.exit(1);
  }
  console.log(
    `✓ ${total} file(s) valid against DocKitty across ${roots.length} root(s): ${roots.join(', ')}${warned ? ` (${warned} warning(s))` : ''}.`,
  );
}

// Run the CLI only when invoked directly, so the module can be imported by tests.
// CLI guard. Compare against the REAL path of argv[1]: when the package is
// installed behind a symlink (pnpm's node_modules, or a node_modules/.bin shim),
// import.meta.url is the resolved path while argv[1] keeps the symlink path, so a
// plain comparison would never match and the gate would exit 0 having done nothing.
function invokedDirectly() {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1] ?? '')).href;
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  run(process.argv);
}
