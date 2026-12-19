/**
 * The native skills drift gate (#504, FR-007, FR-003, SC-002). The skills under
 * `src/skills/` are hand-written, not generated, so this fails when one contradicts
 * its sources: the vocabulary (`vocabulary-core.mjs`), `src/package.json` (`bin`,
 * `version`) and the served routes (`SURFACE_ROUTES`), or when it breaks a delivery
 * rule (no repo-internal paths, tag-pinned links, the provenance line, the thin
 * scaffold's limits).
 *
 * Every check is a pure function over a skill's text, and the same `checkSkill` runs
 * on the shipped skills (which must yield nothing) and on the seeded positive controls
 * in `fixtures/native-skills/` (each of which must yield exactly its own check id), so
 * an absence check can't pass blind.
 *
 * Each finding says whether the skill drifted (the shipped copy was edited) or is stale
 * (a source moved on and the copy didn't), where the two can be told apart (S-13): a
 * version pin older than the package's is stale, any other mismatch is drift. A name
 * missing from `bin`, the routes or the vocabulary could be either, and says so.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { CANONICAL_REQUIRED, DOC_TYPES, KINDS, SECTION_TYPE, STATUSES } from '../lib/vocabulary-core.mjs';
import { DEFAULT_GHERKIN_SECTION } from '../lib/gherkin/options.mjs';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const SKILLS_DIR = path.join(SRC, 'skills');
const FIXTURES = path.join(SRC, 'tests', 'fixtures', 'native-skills');
const read = (file: string) => readFileSync(file, 'utf8');

const EXPECTED_SKILLS = ['doc-kitty-find', 'doc-kitty-scaffold', 'doc-kitty-write'];
const SCAFFOLD_MAX_LINES = 60;
const PROVENANCE = 'Doc Kitty skill, shipped in';
const COMMON_DOCS = 'Common Docs specification v1.2';
const FORBIDDEN: ReadonlyArray<[id: string, pattern: RegExp, shown: string]> = [
  ['forbidden-node-src', /\bnode src\//, 'node src/'],
  ['forbidden-parent-path', /\.\.\/\.\.\//, '../../'],
  ['forbidden-pnpm-generate', /\bpnpm generate:/, 'pnpm generate:'],
  // A `spec-kitty` command or name, not the `@spec-kitty/…` package scope.
  ['forbidden-spec-kitty', /(?<![\w@/.-])spec-kitty(?=[\s`.,;:!?)'"]|$)/m, 'spec-kitty'],
];

/**
 * Backticked bare tokens that aren't vocabulary values when a sentence names statuses,
 * sections or required fields: frontmatter and registry field names, options and the
 * skills' own names. A non-canonical *field* listed as required escapes this way; one
 * that isn't a field name at all (`summary`) is still caught. Held lowercased: tokens are
 * compared in any case.
 */
const NOT_VALUES = new Set([
  'title', 'description', 'doc_status', 'updated', 'kind', 'type', 'tags', 'related', 'sources', 'resource',
  'stale_after', 'verified', 'generated', 'agent', 'keywords', 'okf_version', 'id', 'url', 'purpose',
  'sections', 'index_basename', 'indexBasename', 'required_fields', 'when_status', 'gherkin', 'markdown', 'includes',
  // The `updated` date format.
  'YYYY-MM-DD',
  ...EXPECTED_SKILLS,
].map((t) => t.toLowerCase()));

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

interface Sources {
  version: string;
  bins: ReadonlySet<string>;
  routes: readonly string[];
  /** `sections` are the frozen defaults (their count); `sectionValues` adds the Gherkin pages' section. */
  vocabulary: { sections: readonly string[]; sectionValues: readonly string[]; statuses: readonly string[]; kinds: readonly string[]; types: readonly string[]; required: readonly string[] };
}

/** `SURFACE_ROUTES` isn't exported, so its values are read from the module text. */
function surfaceRoutes(): string[] {
  const body = /const SURFACE_ROUTES = \{([\s\S]*?)\} as const/.exec(read(path.join(SRC, 'lib', 'served-surfaces.ts')))?.[1] ?? '';
  return [...body.matchAll(/^\s*\w+: '(\/[^']+)'/gm)].map((m) => m[1]);
}

function loadSources(): Sources {
  const pkg = JSON.parse(read(path.join(SRC, 'package.json'))) as { version: string; bin: Record<string, string> };
  return {
    version: pkg.version,
    bins: new Set(Object.keys(pkg.bin)),
    routes: surfaceRoutes(),
    vocabulary: {
      sections: Object.keys(SECTION_TYPE),
      sectionValues: [...Object.keys(SECTION_TYPE), DEFAULT_GHERKIN_SECTION],
      statuses: STATUSES,
      kinds: KINDS,
      types: DOC_TYPES,
      required: CANONICAL_REQUIRED,
    },
  };
}

// ---------------------------------------------------------------------------
// The checks: pure functions over one skill's text
// ---------------------------------------------------------------------------

type State = 'drifted' | 'stale' | 'drifted or stale';
interface Finding {
  id: string;
  state: State;
  message: string;
}
const finding = (id: string, state: State, message: string): Finding => ({ id, state, message: `${state}: ${message}` });

const paragraphs = (text: string) => text.split(/\n\s*\n/);
/** Sentences, a list item never running into the next. */
const sentences = (text: string) =>
  paragraphs(text)
    .flatMap((p) => p.split(/\n(?=\s*(?:[-*]|\d+\.)\s)/))
    .flatMap((p) => p.replace(/\s*\n\s*/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z`*[(])/));
/** The prose: no frontmatter, no fenced code. */
const prose = (text: string) => text.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^```[\s\S]*?^```/gm, '');
const lineCount = (text: string) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** A full semver version, prerelease included (`0.9.0-rc.1`); build metadata isn't used. */
const SEMVER = String.raw`\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?`;
/** The provenance line's `v<version>`, read whole: `v0.9.0-rc.1` is not `v0.9.0`. */
const PROVENANCE_VERSION = new RegExp(String.raw`\bv(${SEMVER})(?![\w.-]*\w)`);

function semver(ref: string): { core: number[]; pre: string[] } | undefined {
  const m = new RegExp(`^v?(${SEMVER})$`).exec(ref);
  if (!m) return undefined;
  const [core, ...rest] = m[1].split('-');
  return { core: core.split('.').map(Number), pre: rest.length ? rest.join('-').split('.') : [] };
}
/** Semver precedence: negative when `a` is older than `b`. */
function compareSemver(a: { core: number[]; pre: string[] }, b: { core: number[]; pre: string[] }): number {
  for (let i = 0; i < 3; i++) if (a.core[i] !== b.core[i]) return a.core[i] - b.core[i];
  // A prerelease is older than its release.
  if (!a.pre.length || !b.pre.length) return b.pre.length - a.pre.length;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const [x, y] = [a.pre[i], b.pre[i]];
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    if (x === y) continue;
    const [nx, ny] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}
/** A pin older than the package version is stale (the source moved on); any other mismatch is drift. */
function pinState(pinned: string, version: string): State {
  const [a, b] = [semver(pinned), semver(version)];
  if (!a || !b) return 'drifted';
  return compareSemver(a, b) < 0 ? 'stale' : 'drifted';
}

/** T008: listed vocabulary values and count words agree with `vocabulary-core.mjs`. */
function checkVocabulary(text: string, { vocabulary: v }: Sources): Finding[] {
  const out: Finding[] = [];
  const sizes: Record<string, readonly string[]> = {
    sections: v.sections, statuses: v.statuses, 'status values': v.statuses, 'required fields': v.required, kinds: v.kinds, types: v.types,
  };
  const count = new RegExp(`\\b(\\d+|${COUNT_WORDS.join('|')})\\s+(?:[a-z-]+\\s+){0,2}?(sections|statuses|status values|required fields|kinds|types)\\b`, 'gi');
  for (const m of text.matchAll(count)) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : COUNT_WORDS.indexOf(m[1].toLowerCase());
    const actual = sizes[m[2].toLowerCase()].length;
    if (n !== actual) out.push(finding('vocab-count', 'drifted or stale', `"${m[0]}", but the vocabulary has ${actual} ${m[2]}`));
  }
  const legal: Record<string, readonly string[]> = { doc_status: v.statuses, kind: v.kinds, type: v.types };
  const value = (field: string, val: string) => {
    if (!legal[field].includes(val)) out.push(finding('vocab-value', 'drifted or stale', `\`${field}\` value "${val}" is not in the vocabulary (${legal[field].join(', ')})`));
  };
  // `doc_status: draft`, `kind: Hub`, `type: Context` (a `<placeholder>` is skipped).
  for (const m of text.matchAll(/(?<![\w.])(doc_status|kind|type):[ \t]*([A-Za-z][\w-]*)/g)) value(m[1], m[2]);
  // `doc_status` (`draft` …), `kind` (… `How-To`, `Hub`, …): the values listed in the parenthesis.
  for (const m of text.matchAll(/`(doc_status|kind)`\s*\(([^)]*)\)/g)) for (const t of m[2].matchAll(/`([^`]+)`/g)) value(m[1], t[1]);
  for (const m of text.matchAll(/--sections[ \t]+([a-z0-9_,-]+)/g)) {
    for (const s of m[1].split(',').filter(Boolean)) {
      if (!v.sectionValues.includes(s)) out.push(finding('vocab-value', 'drifted or stale', `section "${s}" is not in the vocabulary (${v.sectionValues.join(', ')})`));
    }
  }
  // Any sentence or list item naming statuses, sections or required fields: each
  // backticked bare token is a value of one of the sets it names, or not a value at all.
  const named: ReadonlyArray<[RegExp, string, readonly string[]]> = [
    [/\bstatus(?:es)?\b|doc_status/i, 'status', v.statuses],
    [/\bsections?\b/i, 'section', v.sectionValues],
    [/\brequired\b/i, 'required field', v.required],
  ];
  // Tokens are matched in any case (`Retired` is no status either) and compared lowercased;
  // a token that is exactly a `kind` or `type` value (`Hub`, `How-To`) is that, not a value
  // of the named sets.
  const otherValues = new Set<string>([...v.kinds, ...v.types]);
  for (const s of sentences(prose(text))) {
    const sets = named.filter(([re]) => re.test(s));
    if (!sets.length) continue;
    for (const [, token] of s.matchAll(/`([a-z][a-z0-9_-]*)`/gi)) {
      const lower = token.toLowerCase();
      if (otherValues.has(token) || NOT_VALUES.has(lower) || sets.some(([, , values]) => values.some((x) => x.toLowerCase() === lower))) continue;
      out.push(finding('vocab-value', 'drifted or stale', `"${token}" is not a ${sets.map(([, what]) => what).join(' or ')} in the vocabulary: "${s}"`));
    }
  }
  // `Required: `a`, `b` (…), …` — the top-level fields, parentheticals dropped.
  for (const m of text.matchAll(/Required:([^;.]*(?:\([^)]*\)[^;.]*)*)/g)) {
    for (const t of m[1].replace(/\([^)]*\)/g, '').matchAll(/`([^`]+)`/g)) {
      if (!v.required.includes(t[1])) out.push(finding('vocab-value', 'drifted or stale', `required field "${t[1]}" is not canonical (${v.required.join(', ')})`));
    }
  }
  // "Required fields are/include `a`, `b` (…)": the listed fields, parentheticals dropped,
  // are canonical. Only this sentence form, so a skill can still name a charter-required
  // field (`stale_after`) elsewhere.
  for (const s of sentences(prose(text))) {
    const m = /\brequired fields (?:are|include)\b(.*)$/i.exec(s);
    if (!m) continue;
    for (const t of m[1].replace(/\([^)]*\)/g, '').matchAll(/`([^`]+)`/g)) {
      if (!v.required.includes(t[1])) out.push(finding('vocab-value', 'drifted or stale', `required field "${t[1]}" is not canonical (${v.required.join(', ')}): "${s}"`));
    }
  }
  for (const s of sentences(text)) {
    if (/\bindex\.md\b/.test(s) && !/index_basename|indexBasename/.test(s)) {
      out.push(finding('index-basename', 'drifted', `names \`index.md\` without the index basename that sets it: "${s}"`));
    }
    if (/adr\/README\.md/.test(s) && !s.includes('dockitty-adr-index')) {
      out.push(finding('adr-index', 'drifted', `mentions \`adr/README.md\` without \`dockitty-adr-index\`, which generates it: "${s}"`));
    }
  }
  return out;
}

/** T009: every `dockitty-*` is a `bin`, and `pnpm exec` runs only `dockitty-*` bins. */
function checkCommands(text: string, { bins }: Sources): Finding[] {
  const out: Finding[] = [];
  for (const [name] of text.matchAll(/(?<![\w-])dockitty-[a-z0-9]+(?:-[a-z0-9]+)*/g)) {
    if (!bins.has(name)) out.push(finding('bin-unknown', 'drifted or stale', `\`${name}\` is not a bin in src/package.json`));
  }
  for (const m of text.matchAll(/\bpnpm exec[ \t]+([^\s`]+)/g)) {
    if (!m[1].startsWith('dockitty-')) out.push(finding('pnpm-exec', 'drifted', `\`pnpm exec ${m[1]}\` runs a command the toolkit doesn't ship`));
  }
  return out;
}

/** T010: every `/api/…` path is a served route; `<x>` matches `[...slug]`. */
function checkRoutes(text: string, { routes }: Sources): Finding[] {
  const patterns = routes.map((r) => new RegExp(`^${r.split(/\[\.\.\.\w+\]/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\\s]+')}$`));
  const out: Finding[] = [];
  for (const [raw] of text.matchAll(/(?:(?<![\w/.-])|(?<=https?:\/\/[\w.-]+(?::\d+)?))\/api\/[\w.<>[\]/-]+/g)) {
    const route = raw.replace(/\.+$/, '').replace(/<[^>]+>/g, 'x');
    if (!patterns.some((p) => p.test(route))) out.push(finding('route-unknown', 'drifted or stale', `\`${raw}\` is not a served route (SURFACE_ROUTES)`));
  }
  return out;
}

function frontmatter(text: string): Record<string, unknown> | undefined {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return undefined;
  try {
    const data = parseYaml(m[1]) as unknown;
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** T011: delivery rules for one skill. */
function checkDelivery(dir: string, text: string, { version }: Sources): Finding[] {
  const out: Finding[] = [];
  for (const [id, pattern, shown] of FORBIDDEN) {
    const m = pattern.exec(text);
    if (m) out.push(finding(id, 'drifted', `names a repo-internal path or command (\`${shown}\`) at offset ${m.index}`));
  }
  const fm = frontmatter(text);
  const keys = fm ? Object.keys(fm).sort() : [];
  if (keys.join() !== 'description,name') out.push(finding('frontmatter-keys', 'drifted', `frontmatter keys are [${keys.join(', ')}], not exactly [name, description]`));
  if (fm?.name !== dir) out.push(finding('frontmatter-name', 'drifted', `frontmatter name "${String(fm?.name)}" is not the directory name "${dir}"`));
  for (const m of text.matchAll(/(?:github\.com\/open-kitty\/doc-kitty\/(?:blob|tree)|raw\.githubusercontent\.com\/open-kitty\/doc-kitty)\/([^/\s)]+)\//g)) {
    if (m[1] !== `v${version}`) out.push(finding('link-ref', pinState(m[1], version), `a link pins ${m[1]}, not v${version} (src/package.json)`));
  }
  const at = text.indexOf(PROVENANCE);
  if (at === -1) out.push(finding('provenance', 'drifted', `no provenance line beginning "${PROVENANCE}"`));
  else {
    const pinned = PROVENANCE_VERSION.exec(text.slice(at, at + 120))?.[1];
    if (pinned !== version) out.push(finding('provenance-version', pinned ? pinState(pinned, version) : 'drifted', `the provenance line names v${pinned ?? '?'}, not v${version}`));
  }
  if (dir === 'doc-kitty-scaffold') {
    const lines = lineCount(text);
    if (lines > SCAFFOLD_MAX_LINES) out.push(finding('scaffold-length', 'drifted', `${lines} lines, over the thin skill's ${SCAFFOLD_MAX_LINES}`));
    if (!text.includes('summarises')) out.push(finding('scaffold-summarises', 'drifted', 'the thin skill doesn\'t say it summarises'));
    if (!/\]\(https:\/\/github\.com\/open-kitty\/doc-kitty\/blob\/[^/)]+\/docs\/context\/convention\.md\)/.test(text)) {
      out.push(finding('scaffold-convention-link', 'drifted', 'the thin skill doesn\'t link the convention'));
    }
  }
  if (dir === 'doc-kitty-write') {
    const passages = paragraphs(text).filter((p) => p.includes('stale_after') && /\bmonths?\b/.test(p));
    if (!passages.length || !passages.every((p) => p.includes('advisory'))) {
      out.push(finding('stale-after-advisory', 'drifted', 'the `stale_after` durations passage doesn\'t call them advisory'));
    }
    if (!passages.length || !passages.every((p) => p.includes(COMMON_DOCS))) {
      out.push(finding('stale-after-spec', 'drifted', `the \`stale_after\` durations passage doesn't cite "${COMMON_DOCS}"`));
    }
  }
  return out;
}

/** Every check that applies to one skill, `dir` being its directory name. */
function checkSkill(dir: string, text: string, sources: Sources): Finding[] {
  return [...checkVocabulary(text, sources), ...checkCommands(text, sources), ...checkRoutes(text, sources), ...checkDelivery(dir, text, sources)];
}

/** The shipped set is exactly the expected skills. */
function checkSkillSet(dirs: readonly string[]): Finding[] {
  const got = [...dirs].sort().join(', ');
  return got === EXPECTED_SKILLS.join(', ') ? [] : [finding('skill-set', 'drifted', `the skills are [${got}], not [${EXPECTED_SKILLS.join(', ')}]`)];
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

const sources = loadSources();
const withVersion = (s: string) => s.replaceAll('{{version}}', sources.version);
const skillDirs = (root: string) => readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const loadSkills = (root: string) => new Map(skillDirs(root).map((d) => [d, withVersion(read(path.join(root, d, 'SKILL.md')))]));

const shipped = loadSkills(SKILLS_DIR);
const base = loadSkills(path.join(FIXTURES, 'base'));

interface Seed {
  check: string;
  skill?: string;
  append?: string;
  replace?: { from: string; to: string };
  pad_to?: number;
  add_skill?: string;
  state?: State;
}
const seeds = parseYaml(read(path.join(FIXTURES, 'seeds.yaml'))) as Seed[];

function mutate(text: string, seed: Seed): string {
  if (seed.append !== undefined) return `${text.trimEnd()}\n\n${withVersion(seed.append)}\n`;
  if (seed.replace) {
    const from = withVersion(seed.replace.from);
    expect(text, `the seed's target "${from}"`).toContain(from);
    return text.replace(from, withVersion(seed.replace.to));
  }
  if (seed.pad_to !== undefined) {
    let out = text;
    while (lineCount(out) < seed.pad_to) out += 'A padding line.\n';
    return out;
  }
  throw new Error(`seed ${seed.check} has no mutation`);
}

const show = (findings: Finding[]) => findings.map((f) => `${f.id}: ${f.message}`);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('the sources the gate reads', () => {
  it('parses the served routes, the bins and the vocabulary', () => {
    expect(sources.routes).toEqual(expect.arrayContaining(['/api/index.json', '/api/pages/[...slug].json']));
    expect(sources.bins.has('dockitty-adr-index')).toBe(true);
    expect(sources.vocabulary.sections).toContain('adr');
    expect(sources.version).toMatch(/^\d+\.\d+\.\d+/);
  });
});

describe('versions are read whole, prerelease included', () => {
  // The base fixtures pinned to an arbitrary version; `src/package.json` stays put, so
  // the package version is injected through the sources.
  const pinnedTo = (dir: string, v: string) => read(path.join(FIXTURES, 'base', dir, 'SKILL.md')).replaceAll('{{version}}', v);
  const at = (version: string): Sources => ({ ...sources, version });

  it.each(EXPECTED_SKILLS)('%s pinned to v0.9.0-rc.1 passes when the package is 0.9.0-rc.1', (dir) => {
    expect(show(checkSkill(dir, pinnedTo(dir, '0.9.0-rc.1'), at('0.9.0-rc.1')))).toEqual([]);
  });

  it.each(EXPECTED_SKILLS)('%s pinned to v0.9.0-rc.1 is stale when the package is 0.9.0', (dir) => {
    const findings = checkSkill(dir, pinnedTo(dir, '0.9.0-rc.1'), at('0.9.0'));
    // Every base fixture carries the provenance line; find and scaffold also link the convention.
    const want = dir === 'doc-kitty-write' ? ['provenance-version'] : ['link-ref', 'provenance-version'];
    expect([...new Set(findings.map((f) => f.id))].sort(), show(findings).join('; ')).toEqual(want);
    expect(findings.map((f) => f.state)).toEqual(findings.map(() => 'stale'));
  });

  it('a release pin ahead of the prerelease package is drift', () => {
    const findings = checkSkill('doc-kitty-find', pinnedTo('doc-kitty-find', '0.9.0'), at('0.9.0-rc.1'));
    expect([...new Set(findings.map((f) => f.id))].sort()).toEqual(['link-ref', 'provenance-version']);
    expect(findings.map((f) => f.state)).toEqual(findings.map(() => 'drifted'));
  });

  it('orders prereleases by semver precedence', () => {
    expect(pinState('v0.9.0-rc.1', '0.9.0-rc.2')).toBe('stale');
    expect(pinState('v0.9.0-rc.2', '0.9.0-rc.10')).toBe('stale');
    expect(pinState('v0.9.0-rc.10', '0.9.0-rc.2')).toBe('drifted');
    expect(pinState('v0.9.0-alpha', '0.9.0-rc.1')).toBe('stale');
  });
});

describe('the required-fields sentence form', () => {
  // One fixture, two sentences: the same field outside the form passes, inside it fails.
  const write = base.get('doc-kitty-write')!;
  const ids = (extra: string) => checkSkill('doc-kitty-write', `${write.trimEnd()}\n\n${extra}\n`, sources).map((f) => f.id);

  it('a charter-required field named outside "Required fields are/include" passes', () => {
    expect(ids('A charter can make `tags` and `stale_after` required too.')).toEqual([]);
  });

  it('the same field listed in "Required fields include" fails', () => {
    expect(ids('Required fields include `title` and `tags`.')).toEqual(['vocab-value']);
  });
});

describe('the shipped skills agree with their sources', () => {
  it('the set is exactly find, scaffold and write', () => {
    expect(show(checkSkillSet([...shipped.keys()]))).toEqual([]);
  });

  it.each(EXPECTED_SKILLS)('%s has no findings', (dir) => {
    expect(shipped.has(dir), `src/skills/${dir}/SKILL.md`).toBe(true);
    expect(show(checkSkill(dir, shipped.get(dir)!, sources))).toEqual([]);
  });
});

describe('the base fixtures have no findings (the seeds\' negative control)', () => {
  it.each(EXPECTED_SKILLS)('%s', (dir) => {
    expect(show(checkSkill(dir, base.get(dir)!, sources))).toEqual([]);
  });
});

describe('each seeded contradiction fails its own check (positive controls)', () => {
  const label = (s: Seed) =>
    (s.append ?? (s.replace ? `${s.replace.from.trim()} -> ${s.replace.to.trim()}` : s.pad_to ? `${s.pad_to} lines` : `+${s.add_skill}`)).replace(/\n/g, ' ⏎ ');

  it('every check id has a seed', () => {
    const ids = new Set(seeds.map((s) => s.check));
    for (const id of ['vocab-count', 'vocab-value', 'index-basename', 'adr-index', 'bin-unknown', 'pnpm-exec', 'route-unknown', ...FORBIDDEN.map(([id]) => id), 'frontmatter-keys', 'frontmatter-name', 'link-ref', 'provenance', 'provenance-version', 'skill-set', 'scaffold-length', 'scaffold-summarises', 'scaffold-convention-link', 'stale-after-advisory', 'stale-after-spec']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it.each(seeds.map((s) => [s.check, label(s), s] as const))('%s <- %s', (check, _label, seed) => {
    if (seed.add_skill) {
      for (const set of [base, shipped]) expect(checkSkillSet([...set.keys(), seed.add_skill]).map((f) => f.id)).toEqual([check]);
      return;
    }
    const dir = seed.skill!;
    for (const [where, set] of [['base fixture', base], ['shipped skill', shipped]] as const) {
      const findings = checkSkill(dir, mutate(set.get(dir)!, seed), sources);
      // Exactly this check, and no other: the seed breaks one rule only.
      expect([...new Set(findings.map((f) => f.id))], `${where} ${dir}: ${show(findings).join('; ')}`).toEqual([check]);
      if (seed.state) expect(findings.map((f) => f.state), where).toEqual(findings.map(() => seed.state));
    }
  });
});
