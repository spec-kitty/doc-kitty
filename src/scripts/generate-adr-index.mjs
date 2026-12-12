#!/usr/bin/env node
/**
 * generate-adr-index.mjs — regenerate the ADR index table in `docs/adr/README.md`.
 * Published as the `dockitty-adr-index` bin (#464); the script path keeps working.
 *
 * Usage:
 *   dockitty-adr-index                         # rewrite in place
 *   dockitty-adr-index --check                 # lockfile check: exit 1 when stale
 *   dockitty-adr-index --check-ids             # no two ADRs share an id (CI): exit 1 naming both paths
 *   dockitty-adr-index --dir <adrDir> --readme <path>
 *   dockitty-adr-index --dir <adrDir> --docs-root <docsRoot>
 *   dockitty-adr-index --docs <docsDir> --dir <adrDir>
 *   node src/scripts/generate-adr-index.mjs …  # the same, by path (0.7.x)
 *
 * Exit 0 on success, 1 when `--check` finds the index stale or `--check-ids`
 * finds a shared id, 2 on a usage error: an unknown option, a missing value,
 * `--check` with `--check-ids`, an ADR folder or README that does not exist, a
 * README with no table, or a charter whose `adr.id` axis is malformed.
 *
 * `--docs` names the site's docs folder: the site config's `exclude` list
 * (ADR-0070) is read for it, and ADRs inside an excluded folder are left out of
 * the table, as the built Hub leaves them out. Without it no config is read.
 *
 * WHY a generator (not a Hub layout) for the OWN tree:
 *   Only `example/` is Astro-built; doc-kitty's own `docs/` tree is validated
 *   but never rendered. So the own-tree ADR index cannot be produced by the
 *   `kind: Hub` layout — it is a GENERATED artifact whose source of truth is the
 *   ADR files themselves, kept honest by `--check` (a lockfile-style
 *   regeneration-clean gate). This is genuine generation, NOT a hand-maintained
 *   bijection gate (#44 / research Decision 5 / C-004).
 *
 * Source of truth per ADR (all three via the SHARED {@link extractAdrMeta}):
 *   - number  ← the id read from the filename/slug leaf by the tree's ADR id
 *               rule (recursive; era subfolders included) — the SOLE number
 *               source for BOTH this generator AND `Hub.astro` (squad F6: no
 *               second number parse). The rule is the charter's `adr.id` axis
 *               (#248, ADR-0069); without it, the `NNNN-` prefix as always.
 *   - title   ← frontmatter `title` (generator-only; not part of the meta triple)
 *   - status  ← body `## Status` (first token, `**`-stripped); when the body has
 *               no `## Status` section, frontmatter `status` (same token rule)
 *   - date    ← frontmatter `updated`, else `date`, UTC-sliced to `YYYY-MM-DD`
 *
 * Single source (#50, D3/F5/F6): `extractAdrMeta` is the one extractor for
 * number+status+date. `discoverAdrs` (this generator) and `buildAdrHubCards`
 * (consumed by `Hub.astro`) both route through it, so the generated own-tree
 * table and the rendered hub match 1:1 by construction over the published+
 * numbered set — never a re-parse on either side.
 *
 * Zero new dependencies: `gray-matter` is already vendored (used by the
 * frontmatter gate); everything else is string/regex work.
 */
import { readFileSync, writeFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { normaliseInstant, formatInstant } from '../lib/vocabulary-core.mjs';
import { walkMarkdownPaths } from '../lib/docs-walk.mjs';
import { loadCharter } from '../lib/vocabulary-loader.mjs';
import {
  ADR_ID_PRESETS,
  DEFAULT_ADR_ID_RULE,
  compareAdrIds,
  matchAdrId,
  resolveAdrIdRule,
} from '../lib/adr-id.mjs';

export { ADR_ID_PRESETS, resolveAdrIdRule };
const MD_EXT = /\.mdx?$/i;

/** Every ADR page under `dir`, as absolute paths: the shared docs-page walk (no `log.md`, dot or `_meta` entries). */
function walk(dir) {
  return walkMarkdownPaths(resolve(dir)).map((rel) => join(dir, rel));
}

/**
 * Extract the decision status from an ADR body's `## Status` section: the first
 * non-empty line, `**`/`` ` ``-stripped, truncated to the leading token up to the
 * first `.`, em-dash (`—`), or whitespace. Pins the real-corpus shapes:
 *   `Accepted`                          → `Accepted`
 *   `Accepted. Supersedes …`            → `Accepted`
 *   `**Accepted** — 2026-08-29. …`      → `Accepted`
 *   `Superseded by [ADR-0005](…)`       → `Superseded`
 */
export function extractStatusToken(content) {
  const lines = content.split('\n');
  const start = statusSectionStart(lines);
  if (start === -1) return '';
  for (let j = start + 1; j < lines.length; j++) {
    if (/^#{1,6}\s/.test(lines[j])) break; // next heading — Status section ended
    const trimmed = lines[j].trim();
    if (!trimmed) continue;
    return statusTokenOf(trimmed);
  }
  return '';
}

/** Index of the body's `## Status` heading line, or `-1` when there is none. */
function statusSectionStart(lines) {
  return lines.findIndex((l) => /^##\s+Status\b/.test(l.trim()));
}

/** The leading status token of one line: `**`/`` ` ``-stripped, up to `.`, `—` or whitespace. */
function statusTokenOf(text) {
  const cleaned = text.replace(/\*\*/g, '').replace(/`/g, '').trim();
  const token = cleaned.match(/^([^\s.—]+)/);
  return token ? token[1] : '';
}

/**
 * The decision status of an ADR: the body `## Status` section when the body has
 * one (the primary source, even when it is empty), else the frontmatter
 * `status` string reduced by the same token rule (#248). A non-string
 * frontmatter value is ignored.
 */
function resolveStatus(content, frontmatter) {
  if (statusSectionStart(content.split('\n')) !== -1) return extractStatusToken(content);
  const fm = frontmatter?.status;
  return typeof fm === 'string' ? statusTokenOf(fm.trim()) : '';
}

/** Format a frontmatter `updated` (or `date`) value to a UTC `YYYY-MM-DD` slice. */
export function formatUpdated(updated) {
  const instant = normaliseInstant(updated);
  // A full timestamp still displays as its UTC date, so the README never churns.
  return instant ? formatInstant(instant.date).slice(0, 10) : String(updated ?? '');
}

/**
 * The SOLE extractor of an ADR's `{ number, status, date }` triple, shared by the
 * own-tree generator ({@link discoverAdrs}) and the Hub layout
 * ({@link buildAdrHubCards} → `Hub.astro`). Single-sourcing all three fields —
 * `number` included (squad F6) — makes the generated table and the rendered hub
 * match 1:1 by construction, and removes the split-brain #50 targets.
 *
 * - `number` is the id the `idRule` reads from the leaf of `slug` (a filename on
 *   the generator side, a route slug on the Hub side — both carry the id). The
 *   default rule is the `NNNN-` prefix (#248, ADR-0069).
 * - `status` is the first token of the body `## Status` section; when the body
 *   has no such section, the frontmatter `status` (#248).
 * - `date` is the frontmatter `updated`, else `date`, UTC-sliced to `YYYY-MM-DD`.
 * - `sortKey` holds the id's `date`/`seq` groups, for {@link compareAdrIds}.
 *
 * Returns `null` for a page that is NOT an included ADR — id-less (README,
 * `template.md`, any file the rule does not match) or `type: Template` — so both
 * callers apply the SAME inclusion rule `discoverAdrs` always had.
 *
 * @param {string} rawMarkdown  The ADR body (frontmatter already stripped:
 *   `matter(...).content` on the generator side, `entry.body` on the Hub side).
 * @param {{ slug?: string, frontmatter?: any, idRule?: import('../lib/adr-id.mjs').AdrIdRule }} [ctx]
 * @returns {{ number: string, status: string, date: string, sortKey: { date: string, seq: number | null } } | null}
 */
export function extractAdrMeta(
  rawMarkdown,
  { slug = '', frontmatter = {}, idRule = DEFAULT_ADR_ID_RULE } = {},
) {
  const leaf = String(slug).split('/').pop()?.replace(MD_EXT, '') ?? '';
  const id = matchAdrId(leaf, idRule);
  if (!id) return null; // id-less (README, template.md, non-ADR) — excluded
  if (frontmatter?.type === 'Template') return null; // Template excluded
  return {
    number: id.id,
    status: resolveStatus(String(rawMarkdown ?? ''), frontmatter),
    date: formatUpdated(frontmatter?.updated ?? frontmatter?.date),
    sortKey: { date: id.date, seq: id.seq },
  };
}

/**
 * The ADR id rule a docs tree declares in `<docsRoot>/_meta/charter.yaml`
 * (`adr.id`), or the `NNNN-` default when there is no charter or no axis. A
 * malformed axis throws, naming the file (#248).
 *
 * @param {string} docsRoot
 * @returns {import('../lib/adr-id.mjs').AdrIdRule}
 */
export function loadAdrIdRule(docsRoot) {
  return loadCharter(docsRoot)?.adrId ?? DEFAULT_ADR_ID_RULE;
}

/** Escape a table cell so a `|` in a title cannot break the Markdown row. */
function escapeCell(value) {
  return String(value).replace(/\|/g, '\\|').trim();
}

/**
 * Discover every ADR under `adrDir` (recursive), excluding `README.md`,
 * `template.md`, and any `type: Template` file, returning entries ordered by
 * ascending ADR id ({@link compareAdrIds}). Number+status+date come SOLELY from
 * {@link extractAdrMeta} (the same extractor the Hub uses); only `title`/`relpath`
 * are generator-local.
 *
 * @param {string} adrDir
 * @param {{ idRule?: import('../lib/adr-id.mjs').AdrIdRule }} [options]
 */
export function discoverAdrs(adrDir, { idRule = DEFAULT_ADR_ID_RULE } = {}) {
  const entries = [];
  for (const file of walk(adrDir)) {
    const base = file.slice(file.lastIndexOf('/') + 1);
    const raw = readFileSync(file, 'utf8');
    const parsed = matter(raw);
    const meta = extractAdrMeta(parsed.content, { slug: base, frontmatter: parsed.data ?? {}, idRule });
    if (!meta) continue; // number-less or type:Template — excluded (single-sourced)
    const relpath = relative(adrDir, file).split('\\').join('/');
    entries.push({
      number: meta.number,
      title: String(parsed.data?.title ?? '').trim(),
      status: meta.status,
      date: meta.date,
      sortKey: meta.sortKey,
      relpath,
    });
  }
  entries.sort(compareAdrIds);
  return entries;
}

/**
 * Build the ordered, single-sourced ADR cards a `kind: Hub` ADR section renders.
 * This is the ADR-child pipeline `Hub.astro` ACTUALLY calls — kept here (not
 * re-implemented in the `.astro`) so the hub and the generated own-tree table
 * derive from ONE extractor and ONE inclusion rule.
 *
 * Mirrors {@link discoverAdrs}: number+status+date come from {@link extractAdrMeta}
 * (returning `null` excludes number-less pages and `type: Template`), and the
 * result is ordered by ADR number ascending. So over the published+numbered set
 * the rendered hub matches the generated table 1:1 (NFR-004, squad F5/F6). The
 * inclusion/ordering key (`number`) is never re-derived in `Hub.astro`.
 *
 * @param {Array<{ slug?: string, data?: any, body?: string }>} adrChildren
 *   The Hub's ADR-kind children: route `slug`, frontmatter `data`, and `body`
 *   (the Astro entry body — where the conventional `## Status` lives).
 * @param {{ idRule?: import('../lib/adr-id.mjs').AdrIdRule }} [options] The tree's
 *   ADR id rule ({@link loadAdrIdRule}); the `NNNN-` default when omitted.
 * @returns {Array<{ slug: string, title: string, description?: string, kind?: string, number: string, status: string, date: string, sortKey: { date: string, seq: number | null } }>}
 */
export function buildAdrHubCards(adrChildren, { idRule = DEFAULT_ADR_ID_RULE } = {}) {
  const cards = [];
  for (const child of adrChildren ?? []) {
    const data = child?.data ?? {};
    const meta = extractAdrMeta(child?.body ?? '', {
      slug: child?.slug ?? '',
      frontmatter: data,
      idRule,
    });
    if (!meta) continue; // number-less or Template — excluded, matching discoverAdrs
    cards.push({
      slug: String(child?.slug ?? ''),
      title: String(data.title ?? ''),
      description: data.description,
      kind: data.kind,
      number: meta.number,
      status: meta.status,
      date: meta.date,
      sortKey: meta.sortKey,
    });
  }
  cards.sort(compareAdrIds);
  return cards;
}

/**
 * Ids that more than one ADR took, each with its files in path order, in id
 * order. Two parallel PRs can pick the same next number by hand; the per-PR
 * gate (`--check-ids`) catches it on each PR's own tree. Once the merge queue is
 * on, CI also runs it on the queue's combined commit (`merge_group`), so two
 * queued PRs that took the same number are caught before either lands
 * (ADR-0072).
 *
 * @param {Array<{ number: string, relpath: string }>} entries from {@link discoverAdrs}
 * @returns {Array<{ number: string, files: string[] }>}
 */
export function duplicateAdrIds(entries) {
  /** @type {Map<string, string[]>} */
  const byId = new Map();
  for (const e of entries) byId.set(e.number, [...(byId.get(e.number) ?? []), e.relpath]);
  return [...byId]
    .filter(([, files]) => files.length > 1)
    .map(([number, files]) => ({ number, files: [...files].sort() }));
}

/** Render the `ID | Title | Status | Date` table (no trailing newline). */
export function buildAdrTable(entries) {
  const rows = entries.map(
    (e) =>
      `| [${e.number}](./${e.relpath}) | ${escapeCell(e.title)} | ${escapeCell(
        e.status,
      )} | ${escapeCell(e.date)} |`,
  );
  return ['| ID | Title | Status | Date |', '|----|-------|--------|------|', ...rows].join(
    '\n',
  );
}

/** The `code` of the error {@link regenerateReadme} throws for a README with no table. */
export const NO_TABLE = 'DK_ADR_INDEX_NO_TABLE';

/**
 * Replace ONLY the contiguous `|`-prefixed table region of `readme` with
 * `table`, preserving the H1 + intro prose above and the trailing prose below.
 */
export function regenerateReadme(readme, table) {
  const lines = readme.split('\n');
  let start = -1;
  let end = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|/.test(lines[i])) {
      if (start === -1) start = i;
      end = i;
    } else if (start !== -1) {
      break; // first non-table line after the block — region ended
    }
  }
  if (start === -1) {
    const err = new Error('generate-adr-index: no `|`-prefixed table region found in the ADR README');
    /** @type {any} */ (err).code = NO_TABLE;
    throw err;
  }
  return [...lines.slice(0, start), ...table.split('\n'), ...lines.slice(end + 1)].join('\n');
}

/**
 * Compute the regenerated README for `{ dir, readme }`. In `--check` mode the
 * caller compares against the on-disk content; otherwise it is written in place.
 *
 * @param {string} dir
 * @param {string} readmePath
 * @param {{ idRule?: import('../lib/adr-id.mjs').AdrIdRule }} [options]
 */
export function computeReadme(dir, readmePath, { idRule = DEFAULT_ADR_ID_RULE } = {}) {
  const current = readFileSync(readmePath, 'utf8');
  const table = buildAdrTable(discoverAdrs(dir, { idRule }));
  return { current, next: regenerateReadme(current, table) };
}

/**
 * The id rule for a run: the charter of `docsRoot`, which defaults to the parent
 * of the ADR folder (`docs/adr` → `docs`).
 */
function ruleFor({ dir, docsRoot }) {
  return loadAdrIdRule(docsRoot ?? dirname(resolve(dir)));
}

/** Regenerate in place. Returns `{ changed }`. */
export function generate({ dir, readme, docsRoot }) {
  const { current, next } = computeReadme(dir, readme, { idRule: ruleFor({ dir, docsRoot }) });
  if (next !== current) writeFileSync(readme, next, 'utf8');
  return { changed: next !== current };
}

/** Lockfile-style check. Returns `{ clean }` (true when already regenerated). */
export function check({ dir, readme, docsRoot }) {
  const { current, next } = computeReadme(dir, readme, { idRule: ruleFor({ dir, docsRoot }) });
  return { clean: next === current };
}

export const USAGE = `usage: dockitty-adr-index [--check | --check-ids] [--dir <adrDir>] [--readme <path>] [--docs-root <docsRoot>] [--docs <docsDir>]

  (no mode)     rewrite the ADR index table in the README
  --check       exit 1 when the README's table is not what the ADRs give
  --check-ids   exit 1 when two ADRs share an id, naming both paths
  --dir         the ADR folder (default: docs/adr)
  --readme      the index README (default: <dir>/README.md)
  --docs-root   the docs root whose _meta/charter.yaml gives the adr.id rule
                (default: the parent of --dir)
  --docs        the site's docs folder; ADRs in its excluded folders are left out`;

/** A command-line mistake: printed with the usage text, exit 2. */
class UsageError extends Error {}

const VALUE_OPTIONS = new Map([
  ['--dir', 'dir'],
  ['--readme', 'readme'],
  ['--docs-root', 'docsRoot'],
  ['--docs', 'docs'],
]);

/**
 * Parse the command line. Throws {@link UsageError} on an unknown option, a
 * positional argument, an option with no value, or both modes at once.
 *
 * @param {string[]} argv `process.argv`
 */
export function parseArgs(argv) {
  const args = { help: false, check: false, checkIds: false, dir: 'docs/adr', readme: null, docsRoot: undefined, docs: undefined };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--check') args.check = true;
    else if (a === '--check-ids') args.checkIds = true;
    else if (VALUE_OPTIONS.has(a)) {
      const value = argv[i + 1];
      if (value === undefined || value === '' || value.startsWith('--')) throw new UsageError(`${a} needs a value`);
      args[VALUE_OPTIONS.get(a)] = value;
      i++;
    } else if (a.startsWith('-')) throw new UsageError(`unknown option ${a}`);
    else throw new UsageError(`unexpected argument ${a}`);
  }
  if (args.check && args.checkIds) throw new UsageError('--check and --check-ids are separate modes; run them one at a time');
  if (!args.readme) args.readme = join(args.dir, 'README.md');
  return args;
}

function isDirectory(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function isFile(p) {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

/**
 * How this run was started, for the fix a stale `--check` names: the bin name
 * when the script runs from an installed package (a `node_modules/.bin` shim),
 * else `node <script path>`, since `dockitty-adr-index` is not on PATH in the
 * toolkit's own repository.
 */
function invocation(argv1 = process.argv[1] ?? '') {
  const script = argv1.split('\\').join('/');
  if (script.includes('/node_modules/') || !/\.mjs$/.test(script)) return 'dockitty-adr-index';
  const rel = relative(process.cwd(), argv1).split('\\').join('/');
  return `node ${rel.startsWith('..') ? script : rel}`;
}

/** The command a stale `--check` tells the reader to run: the same paths, no mode. */
function regenerateCommand({ dir, readme, docsRoot, docs }) {
  const parts = [invocation()];
  if (dir !== 'docs/adr') parts.push('--dir', dir);
  if (readme !== join(dir, 'README.md')) parts.push('--readme', readme);
  if (docsRoot !== undefined) parts.push('--docs-root', docsRoot);
  if (docs !== undefined) parts.push('--docs', docs);
  return parts.join(' ');
}

/** Print a usage problem and exit 2. */
function usageExit(message, { withUsage = false } = {}) {
  console.error(`✖ dockitty-adr-index: ${message}`);
  if (withUsage) console.error(USAGE);
  process.exit(2);
}

async function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    if (err instanceof UsageError) usageExit(err.message, { withUsage: true });
    throw err;
  }
  if (args.help) {
    console.log(USAGE);
    return;
  }
  const { check: isCheck, checkIds, dir, readme, docsRoot, docs } = args;
  if (!isDirectory(dir)) usageExit(`the ADR folder ${dir} does not exist or is not a folder`);
  if (docsRoot !== undefined && !isDirectory(docsRoot)) usageExit(`the docs root ${docsRoot} does not exist or is not a folder`);
  if (!checkIds && !isFile(readme)) usageExit(`the index README ${readme} does not exist`);
  if (docs !== undefined) {
    // Registers the site's excluded folders with the shared walk (ADR-0070).
    const { announceIndexNames, resolveSiteIndexBasenames } = await import('./site-index-names.mjs');
    try {
      announceIndexNames(resolveSiteIndexBasenames(docs, { tool: 'generate-adr-index' }));
    } catch (err) {
      usageExit(err instanceof Error ? err.message : String(err));
    }
  }
  let idRule;
  try {
    idRule = ruleFor({ dir, docsRoot });
  } catch (err) {
    // A malformed charter is a configuration error (exit 2). A system error,
    // such as EACCES on the charter, is not a usage error: let it surface.
    if (/** @type {any} */ (err)?.code) throw err;
    usageExit(err instanceof Error ? err.message : String(err));
  }
  if (checkIds) {
    const entries = discoverAdrs(dir, { idRule });
    // A file the id rule cannot read is in neither the table nor this check:
    // name it, so a mistyped number (72- for 0072-) is seen. Not a failure, as
    // a folder may hold notes that are not ADRs, so warn only about a markdown
    // name that looks like a mistyped ADR: it starts with a digit or with `adr`.
    const read = new Set(entries.map((e) => e.relpath));
    const skipped = walk(dir)
      .map((f) => relative(dir, f).split('\\').join('/'))
      .filter(
        (rel) =>
          !read.has(rel) &&
          !/(^|\/)(README|template)\.mdx?$/i.test(rel) &&
          /^(\d|adr)[^/]*\.mdx?$/i.test(rel.slice(rel.lastIndexOf('/') + 1)),
      );
    for (const rel of skipped) {
      console.warn(`⚠ ${rel}: its name gives no ADR id under this tree's rule, so it is not in the index or this check.`);
    }
    const shared = duplicateAdrIds(entries);
    if (shared.length > 0) {
      console.error(`✖ ${shared.length} ADR id(s) in ${dir} are taken by more than one ADR:`);
      for (const { number, files } of shared) console.error(`  ${number}: ${files.join(', ')}`);
      console.error('  Keep the ADR that landed first and renumber the other to the next free number.');
      process.exit(1);
    }
    console.log(`✓ ${entries.length} ADR id(s), all unique, in ${dir}.`);
    return;
  }
  let result;
  try {
    const { current, next } = computeReadme(dir, readme, { idRule });
    if (isCheck) result = { clean: next === current };
    else {
      if (next !== current) writeFileSync(readme, next, 'utf8');
      result = { changed: next !== current };
    }
  } catch (err) {
    // Only a README with no table is a usage error. An unreadable file or an
    // ADR with broken frontmatter surfaces as itself (exit 1, with the cause).
    if (/** @type {any} */ (err)?.code !== NO_TABLE) throw err;
    usageExit(err.message);
  }
  if (isCheck) {
    if (!result.clean) {
      console.error(
        `✖ ${readme} is out of sync with the ADR sources.\n` +
          `  Run \`${regenerateCommand(args)}\` and commit the result ` +
          `(the ADR index is a generated artifact, kept honest by this lockfile check).`,
      );
      process.exit(1);
    }
    console.log(`✓ ${readme} is regeneration-clean (ADR index in sync).`);
    return;
  }
  console.log(
    result.changed
      ? `✓ regenerated the ADR index in ${readme}.`
      : `✓ ${readme} already up to date (no change).`,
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
  await main(process.argv);
}
