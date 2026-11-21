/**
 * WP05 T032 — the draft-publication setting, without a build (FR-013, FR-014,
 * FR-017): the resolver, the env-file reader and the loader's per-entry policy.
 * `draft-publication-build.test.ts` proves the same setting on the built site.
 *
 * Mission: sidebar-frame-header-carrier-01M4T3CB, WP05.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { restoreInternalEnv } from './helpers/restore-internal-env';
import {
  INTERNAL_ENV_NAMES,
  DK_INDEX_BASENAME_ENV,
  DK_DOCS_ROOT_ENV,
  DK_CHROME_OPTIONS_ENV,
  DK_PDF_OPTIONS_ENV,
  DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV,
  DK_GHERKIN_ROUTE_ENV,
  DK_PUBLISH_DRAFTS_RESOLVED_ENV,
} from '../lib/internal-env.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import matter from 'gray-matter';

import {
  DK_PUBLISH_DRAFTS_ENV,
  PUBLISH_DRAFTS_DEFAULT,
  describePublishDrafts,
  draftRoutesOf,
  findSiteRoot,
  isDraftStatus,
  parseEnvFile,
  publishDraftsInForce,
  readEnvFiles,
  redirectsToDrafts,
  resolveDraftPublication,
  resolveDraftPublicationForGate,
  resolvePublishDrafts,
  routeOfTarget,
  takeSiteFlags,
} from '../lib/draft-publication.mjs';
import { applyDraftPolicy, docKittyDocsLoader } from '../lib/schema.js';
import { checkCoverage, urlToDistFile } from '../scripts/check-redirect-coverage.mjs';
import { createBuildState, type BuildState } from '../lib/build-state.js';
import { defineDocKittyIntegrations, draftPublicationIntegration, routeShapingSource, ROUTE_SHAPING_MODULE_ID, type DocKittyOptions, type RouteShapingOptions } from '../lib/config.js';
import { docKittyIntegrations } from './helpers/remark-stack.js';
import { shapeSidebar } from '../lib/route-shaping.js';
import { ROOT_ENTRY_ID, isDraftEntry } from '../lib/metadata.js';

describe('resolvePublishDrafts', () => {
  it('is on when nothing sets it (owner decision 2026-10-13: drafts are built by default)', () => {
    expect(PUBLISH_DRAFTS_DEFAULT).toBe(true);
    expect(resolvePublishDrafts({}, {})).toBe(true);
    expect(describePublishDrafts({}, {})).toEqual({ publish: true, source: 'default' });
  });

  it('accepts on and off, ignoring case and surrounding whitespace', () => {
    for (const value of ['on', 'ON', ' On ', '\ton\n']) {
      expect(resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: value }), value).toBe(true);
    }
    for (const value of ['off', 'OFF', ' Off ']) {
      expect(resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: value }), value).toBe(false);
    }
  });

  it('prefers the process environment over the env file', () => {
    const on = { [DK_PUBLISH_DRAFTS_ENV]: 'on' };
    const off = { [DK_PUBLISH_DRAFTS_ENV]: 'off' };
    expect(describePublishDrafts(off, on)).toEqual({ publish: false, source: 'process environment' });
    expect(describePublishDrafts(on, off)).toEqual({ publish: true, source: 'process environment' });
  });

  it('uses the env file when the process environment does not set it', () => {
    // `off` is the value that differs from the default, so this is the case
    // that shows the file was read.
    expect(describePublishDrafts({}, { [DK_PUBLISH_DRAFTS_ENV]: 'off' })).toEqual({
      publish: false,
      source: 'env file',
    });
    expect(describePublishDrafts({}, { [DK_PUBLISH_DRAFTS_ENV]: 'on' })).toEqual({
      publish: true,
      source: 'env file',
    });
  });

  it('treats an empty or blank value as not set, falls through, and reports a blank-only setting as set but empty', () => {
    const file = { [DK_PUBLISH_DRAFTS_ENV]: 'off' };
    expect(resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: '' }, file)).toBe(false);
    expect(resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: '   ' }, file)).toBe(false);
    // Blank everywhere: the default value, reported as set but empty, not as never set.
    expect(describePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: '' }, { [DK_PUBLISH_DRAFTS_ENV]: '' })).toEqual({
      publish: true,
      source: 'set but empty',
    });
    expect(describePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: '   ' }, {}).source).toBe('set but empty');
    expect(describePublishDrafts({}, {}).source).toBe('default');
  });

  it('rejects any other value, naming the setting, both accepted values and the offender (FR-017)', () => {
    for (const value of ['maybe', 'true', '1', 'yes', 'onn']) {
      let message = '';
      try {
        resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: value });
      } catch (err) {
        message = (err as Error).message;
      }
      expect(message, value).toContain('DK_PUBLISH_DRAFTS');
      expect(message, value).toContain('"on"');
      expect(message, value).toContain('"off"');
      expect(message, value).toContain(`"${value}"`);
      expect(message, value).toContain('"on" is the default');
    }
  });

  it('rejects an invalid env-file value too, and says it came from the file', () => {
    expect(() => resolvePublishDrafts({}, { [DK_PUBLISH_DRAFTS_ENV]: 'sometimes' })).toThrow(
      /env file sets it to "sometimes"/,
    );
  });

  it('does not let a valid env-file value hide an invalid process value', () => {
    expect(() =>
      resolvePublishDrafts({ [DK_PUBLISH_DRAFTS_ENV]: 'nope' }, { [DK_PUBLISH_DRAFTS_ENV]: 'on' }),
    ).toThrow(/process environment/);
  });
});

describe('publishDraftsInForce', () => {
  it('uses what the integration recorded for this build', () => {
    expect(publishDraftsInForce({ [DK_PUBLISH_DRAFTS_RESOLVED_ENV]: 'on' })).toBe(true);
    // The recorded value already includes the env file, so it beats the raw setting.
    expect(
      publishDraftsInForce({ [DK_PUBLISH_DRAFTS_RESOLVED_ENV]: 'off', [DK_PUBLISH_DRAFTS_ENV]: 'on' }),
    ).toBe(false);
  });

  it('falls back to the setting, and then to the default, when no integration ran', () => {
    expect(publishDraftsInForce({})).toBe(true);
    expect(publishDraftsInForce({ [DK_PUBLISH_DRAFTS_ENV]: 'off' })).toBe(false);
    expect(publishDraftsInForce({ [DK_PUBLISH_DRAFTS_ENV]: 'on' })).toBe(true);
    expect(() => publishDraftsInForce({ [DK_PUBLISH_DRAFTS_ENV]: 'maybe' })).toThrow(/DK_PUBLISH_DRAFTS/);
  });
});

describe('isDraftStatus', () => {
  it('counts draft and absent as draft, anything else as published', () => {
    expect(isDraftStatus('draft')).toBe(true);
    expect(isDraftStatus(undefined)).toBe(true);
    expect(isDraftStatus(null)).toBe(true);
    expect(isDraftStatus('active')).toBe(false);
    expect(isDraftStatus('deprecated')).toBe(false);
  });
});

describe('env files', () => {
  const dirs: string[] = [];
  const site = (files: Record<string, string>): string => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dk-drafts-'));
    dirs.push(dir);
    for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
    return dir;
  };
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it('parses DK_ settings: comments, export prefix, quotes, trailing comment', () => {
    expect(
      parseEnvFile(
        [
          '# a comment',
          'DK_PUBLISH_DRAFTS=on',
          'export DK_A = "two words"',
          "DK_B='x' # note",
          'DK_C=plain # note',
          'OTHER=ignored',
          'not a setting',
        ].join('\r\n'),
      ),
    ).toEqual({ DK_PUBLISH_DRAFTS: 'on', DK_A: 'two words', DK_B: 'x', DK_C: 'plain' });
  });

  it('.env.production reaches a build only, .env.development the dev server only', () => {
    const live = site({ '.env.production': 'DK_PUBLISH_DRAFTS=off\n' });
    expect(resolvePublishDrafts({}, readEnvFiles(live, 'production'))).toBe(false);
    expect(resolvePublishDrafts({}, readEnvFiles(live, 'development'))).toBe(true);
    const dev = site({ '.env.development': 'DK_PUBLISH_DRAFTS=off\n' });
    expect(resolvePublishDrafts({}, readEnvFiles(dev, 'development'))).toBe(false);
    expect(resolvePublishDrafts({}, readEnvFiles(dev, 'production'))).toBe(true);
  });

  it('a plain .env applies to both modes, and a mode file overrides it', () => {
    const root = site({ '.env': 'DK_PUBLISH_DRAFTS=off\n', '.env.development': 'DK_PUBLISH_DRAFTS=on\n' });
    expect(resolvePublishDrafts({}, readEnvFiles(root, 'production'))).toBe(false);
    expect(resolvePublishDrafts({}, readEnvFiles(root, 'development'))).toBe(true);
  });

  it("the example's .env.example shows the live setting, commented out", () => {
    const exampleRoot = path.resolve(import.meta.dirname, '../../example');
    const text = readFileSync(path.join(exampleRoot, '.env.example'), 'utf8');
    // Shipped commented out, so copying the file changes nothing by accident.
    expect(parseEnvFile(text)).toEqual({});
    expect(text).toMatch(/^# DK_PUBLISH_DRAFTS=off$/m);
    // Uncommented, as a live deployment would have it, the line turns drafts off.
    const live = site({ '.env.production': text.replace(/^# (DK_PUBLISH_DRAFTS=off)$/m, '$1') });
    expect(describePublishDrafts({}, readEnvFiles(live, 'production'))).toEqual({
      publish: false,
      source: 'env file',
    });
  });

  it('local files win over their shared counterparts; no files means no settings', () => {
    const root = site({ '.env': 'DK_PUBLISH_DRAFTS=off\n', '.env.local': 'DK_PUBLISH_DRAFTS=on\n' });
    expect(readEnvFiles(root, 'production')).toEqual({ DK_PUBLISH_DRAFTS: 'on' });
    expect(readEnvFiles(site({}), 'production')).toEqual({});
  });
});

describe('applyDraftPolicy (docs loader)', () => {
  const entry = (id: string, data: Record<string, unknown>) => ({ id, data, body: 'text' });

  it('drops a draft, and an entry without a status, when drafts are off', () => {
    expect(applyDraftPolicy(entry('guides/wip', { doc_status: 'draft' }), false)).toBeNull();
    expect(applyDraftPolicy(entry('guides/wip', {}), false)).toBeNull();
  });

  it('keeps a published entry untouched in both modes', () => {
    const page = entry('guides/done', { doc_status: 'active' });
    expect(applyDraftPolicy(page, false)).toBe(page);
    expect(applyDraftPolicy(page, true)).toBe(page);
  });

  it('never filters the site root page, whatever its status', () => {
    const root = entry('index', { doc_status: 'draft' });
    expect(applyDraftPolicy(root, false)).toBe(root);
    expect(applyDraftPolicy(root, true)).toBe(root);
  });

  it('keeps a draft out of search when drafts are on, without touching the original', () => {
    const draft = entry('guides/wip', { doc_status: 'draft', title: 'WIP' });
    const kept = applyDraftPolicy(draft, true);
    expect(kept).toEqual({ id: 'guides/wip', body: 'text', data: { doc_status: 'draft', title: 'WIP', pagefind: false } });
    expect(draft.data).not.toHaveProperty('pagefind');
    // Already marked: the same object comes back, so the loader's sweep is a no-op.
    expect(applyDraftPolicy(kept!, true)).toBe(kept);
  });
});


describe('docKittyDocsLoader: a content store kept from a build with the other value', () => {
  // Astro keeps the content store between builds, and its glob loader does not
  // touch an entry whose file digest is unchanged. So after a build with the
  // other value the store still holds what that build decided. The wrapped
  // `load()` has to correct it; the example cannot show this in a build test,
  // so the loader is driven here against a store seeded the way the earlier
  // build would have left it.
  restoreInternalEnv();
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
  });

  type Entry = { id: string; data: Record<string, unknown>; digest?: string; filePath?: string };
  const digestOf = (text: string): string => createHash('sha1').update(text).digest('hex');
  const SOURCES: Record<string, string> = {
    'guides/done.md': '---\ntitle: Done\ndoc_status: active\n---\nBody.\n',
    'guides/wip.md': '---\ntitle: WIP\ndoc_status: draft\n---\nBody.\n',
    'guides/unset.md': '---\ntitle: Unset\n---\nBody.\n',
  };

  /** A docs tree on disk and a store in the shape Astro hands a loader. */
  function fixture(seed: (id: string, file: string) => Entry | null) {
    const root = mkdtempSync(path.join(tmpdir(), 'dk-loader-'));
    dirs.push(root);
    const entries = new Map<string, Entry>();
    for (const [rel, text] of Object.entries(SOURCES)) {
      const abs = path.join(root, 'docs', rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, text, 'utf8');
      const id = rel.replace(/\.md$/, '');
      const seeded = seed(id, `docs/${rel}`);
      if (seeded) entries.set(id, { ...seeded, digest: digestOf(text), filePath: `docs/${rel}` });
    }
    const store = {
      get: (id: string) => entries.get(id),
      has: (id: string) => entries.has(id),
      keys: () => [...entries.keys()],
      values: () => [...entries.values()],
      entries: () => [...entries.entries()],
      delete: (id: string) => void entries.delete(id),
      clear: () => entries.clear(),
      // Like Astro's store: an entry whose digest it already holds is left alone.
      set: (entry: Entry) => {
        if (entries.get(entry.id)?.digest === entry.digest && entry.digest !== undefined) return false;
        entries.set(entry.id, entry);
        return true;
      },
      addModuleImport: () => {},
      addAssetImports: () => {},
    };
    const context = {
      collection: 'docs',
      store,
      config: {
        root: pathToFileURL(`${root}/`),
        srcDir: pathToFileURL(`${root}/src/`),
        legacy: { collections: false },
      },
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
      parseData: async ({ data }: { data: Record<string, unknown> }) => data,
      generateDigest: digestOf,
      entryTypes: new Map([
        [
          '.md',
          {
            getEntryInfo: async ({ contents }: { contents: string }) => {
              const parsed = matter(contents);
              return { data: parsed.data, body: parsed.content };
            },
          },
        ],
      ]),
    };
    const loader = docKittyDocsLoader({ base: path.join(root, 'docs') });
    const load = (): Promise<void> => loader.load(context as unknown as Parameters<typeof loader.load>[0]);
    return { entries, load };
  }

  it('on -> off: drafts an earlier ON build left in the store are gone after an OFF load', async () => {
    // What an ON build stores: every page, drafts marked `pagefind: false`.
    const { entries, load } = fixture((id) => ({
      id,
      data:
        id === 'guides/done'
          ? { title: 'Done', doc_status: 'active' }
          : { title: id, ...(id === 'guides/wip' ? { doc_status: 'draft' } : {}), pagefind: false },
    }));
    expect([...entries.keys()].sort()).toEqual(['guides/done', 'guides/unset', 'guides/wip']);

    process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV] = 'off';
    await load();

    expect([...entries.keys()]).toEqual(['guides/done']);
  });

  it('off -> on: drafts come back, and a draft stored without the search opt-out gains it', async () => {
    // `guides/wip` is seeded as a store could hold it without the marker (an
    // entry written before the setting existed); `guides/unset` is absent, as
    // an OFF build leaves it.
    const { entries, load } = fixture((id) =>
      id === 'guides/unset'
        ? null
        : { id, data: { title: id, doc_status: id === 'guides/wip' ? 'draft' : 'active' } },
    );

    process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV] = 'on';
    await load();

    expect([...entries.keys()].sort()).toEqual(['guides/done', 'guides/unset', 'guides/wip']);
    expect(entries.get('guides/wip')!.data.pagefind).toBe(false);
    expect(entries.get('guides/unset')!.data.pagefind).toBe(false);
    expect(entries.get('guides/done')!.data).not.toHaveProperty('pagefind');
  });
});

describe('draftPublicationIntegration', () => {
  const saved = { ...process.env };
  afterEach(() => {
    for (const name of [DK_PUBLISH_DRAFTS_ENV, DK_PUBLISH_DRAFTS_RESOLVED_ENV]) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });

  const DOCS = path.resolve(import.meta.dirname, '../../example/docs');
  const setup = (value: string | undefined, command = 'build'): BuildState => {
    if (value === undefined) delete process.env[DK_PUBLISH_DRAFTS_ENV];
    else process.env[DK_PUBLISH_DRAFTS_ENV] = value;
    const options: RouteShapingOptions = {
      docsDir: DOCS,
      base: '/doc-kitty',
      indexBasename: ['README', 'index'],
      shapeSidebar: true,
      pagination: true,
    };
    const state = createBuildState();
    const hook = draftPublicationIntegration(options, state).hooks['astro:config:setup'] as unknown as (
      arg: unknown,
    ) => void;
    // A site root with no env files, so only the process environment counts.
    hook({ command, config: { root: new URL('file:///nonexistent-dk-site/') } });
    return state;
  };

  it('on by default: records on, lists no unpublished directory, and says how to turn drafts off', () => {
    const lines: string[] = [];
    const log = console.log;
    console.log = (line: string) => void lines.push(line);
    let state: BuildState;
    try {
      state = setup(undefined);
    } finally {
      console.log = log;
    }
    expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('on');
    expect(process.env[DK_PUBLISH_DRAFTS_ENV]).toBeUndefined();
    expect(state.unpublishedDirs).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('[dk-drafts] DK_PUBLISH_DRAFTS=on (default): draft pages are built, listed and marked noindex.');
    expect(lines[0]).toContain('Set DK_PUBLISH_DRAFTS=off in a live deployment');
  });

  it('off: records off and hands the draft slugs to sidebar shaping', () => {
    const state = setup('off');
    expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('off');
    expect([...state.unpublishedDirs].sort()).toEqual([
      'adr/template',
      'architecture/diagram-contrast-fixture',
      'behaviour/shipping/track-consignment',
      'context/audience/draft-persona',
      'guides/markua-footnotes-malformed',
      'presentations/draft-preview',
    ]);
    // Published pages are not listed, the promoted Plans section among them.
    expect(state.unpublishedDirs).not.toContain('guides/getting-started');
    expect(state.unpublishedDirs).not.toContain('plans');
  });

  it('on: records on, lists no unpublished directory, and leaves the user setting alone', () => {
    const state = setup('on');
    expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('on');
    expect(process.env[DK_PUBLISH_DRAFTS_ENV]).toBe('on');
    expect(state.unpublishedDirs).toEqual([]);
  });

  it('an invalid value throws from the setup hook, which stops the build (FR-017)', () => {
    expect(() => setup('maybe')).toThrow(/DK_PUBLISH_DRAFTS must be "on" or "off"/);
  });

  it('the bare-Node draft routes are the ones the integration hands to sidebar shaping', () => {
    // The integration calls `draftRoutesOf`, the walker the gates use; this
    // checks the hand-over to sidebar shaping on the example tree.
    const fromIntegration = [...setup('off').unpublishedDirs].sort();
    const fromGates = [...draftRoutesOf(DOCS, ['README', 'index'])].map((r) => r.slice(1, -1)).sort();
    expect(fromGates).toEqual(fromIntegration);
    expect(fromGates).toContain('context/audience/draft-persona');
    expect(fromGates).not.toContain('');
  });

  describe('a draft index file beside a published sibling on the same route', () => {
    const dirs: string[] = [];
    afterEach(() => {
      while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
    });
    // `x/README.md` is a draft, `x/index.md` is published: both are `/x/`.
    const meta = (value: 'on' | 'off') => {
      const docs = mkdtempSync(path.join(tmpdir(), 'dk-draft-index-'));
      dirs.push(docs);
      mkdirSync(path.join(docs, 'x'));
      writeFileSync(path.join(docs, 'README.md'), '---\ntitle: Home\ndoc_status: active\n---\n');
      writeFileSync(path.join(docs, 'x/README.md'), '---\ntitle: SECRET DRAFT TITLE\ndoc_status: draft\n---\n');
      writeFileSync(path.join(docs, 'x/index.md'), '---\ntitle: Public\ndoc_status: active\n---\n');
      process.env[DK_PUBLISH_DRAFTS_ENV] = value;
      const options: RouteShapingOptions = {
        docsDir: docs,
        base: '/',
        indexBasename: ['README', 'index'],
        shapeSidebar: true,
        pagination: true,
      };
      const state = createBuildState();
      const hook = draftPublicationIntegration(options, state).hooks['astro:config:setup'] as unknown as (
        arg: unknown,
      ) => void;
      hook({ command: 'build', config: { root: new URL('file:///nonexistent-dk-site/') } });
      const source = routeShapingSource(options, state);
      const data = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1));
      return { state, source, data };
    };

    it('off: the draft title does not label the group, and the served route is not unpublished', () => {
      const { state, source, data } = meta('off');
      expect(source).not.toContain('SECRET DRAFT TITLE');
      // FR-004: there is no demotion now (the build refuses this tree before the sidebar matters);
      // the published `x/index.md` labels the group, never the withheld draft.
      expect(data.directoryMeta.filter(([dir]: [string]) => dir === 'x').map(([, m]: [string, { label: string }]) => m.label)).toEqual(['Public']);
      expect(state.unpublishedDirs).not.toContain('x');
    });

    it('on: the metadata is unchanged', () => {
      const { state, source } = meta('on');
      expect(source).toContain('SECRET DRAFT TITLE');
      expect(state.unpublishedDirs).toEqual([]);
    });
  });

  describe('redirects into draft pages', () => {
    const STUB = (to: string): string =>
      `<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}">`;
    const REDIRECTS = {
      '/guides/old-getting-started/': '/doc-kitty/guides/getting-started/',
      '/plans/features/mission-alpha/': '/doc-kitty/plans/missions/mission-alpha/',
      '/plans/features/mission-beta/': { status: 301, destination: '/doc-kitty/plans/missions/mission-beta' },
    };
    const outDirs: string[] = [];
    afterEach(() => {
      while (outDirs.length) rmSync(outDirs.pop()!, { recursive: true, force: true });
    });

    /**
     * A docs tree of its own, in which the two redirect targets are drafts. The
     * example's `plans/missions/` pages were promoted to active, so the example
     * no longer holds a redirect that ends at a draft.
     */
    function draftDocs(): string {
      const docs = mkdtempSync(path.join(tmpdir(), 'dk-withheld-docs-'));
      outDirs.push(docs);
      const page = (rel: string, status: string): void => {
        mkdirSync(path.dirname(path.join(docs, rel)), { recursive: true });
        writeFileSync(path.join(docs, rel), `---\ntitle: T\ndoc_status: ${status}\n---\n`, 'utf8');
      };
      page('guides/getting-started.md', 'active');
      page('plans/missions/mission-alpha.md', 'draft');
      page('plans/missions/mission-beta.md', 'draft');
      return docs;
    }

    /** Run both hooks over a fake output holding one stub per redirect, plus a real page. */
    function build(value: string): { warnings: string[]; out: string } {
      process.env[DK_PUBLISH_DRAFTS_ENV] = value;
      const out = mkdtempSync(path.join(tmpdir(), 'dk-withheld-'));
      outDirs.push(out);
      for (const from of Object.keys(REDIRECTS)) {
        mkdirSync(path.join(out, from), { recursive: true });
        writeFileSync(path.join(out, from, 'index.html'), STUB('/somewhere/'), 'utf8');
      }
      const hooks = draftPublicationIntegration({
        docsDir: draftDocs(),
        base: '/doc-kitty',
        indexBasename: ['README', 'index'],
        shapeSidebar: true,
        pagination: true,
      }).hooks as unknown as Record<string, (arg: unknown) => void>;
      const warnings: string[] = [];
      const warn = console.warn;
      console.warn = (line: string) => void warnings.push(line);
      try {
        hooks['astro:config:setup']!({
          command: 'build',
          config: { root: new URL('file:///nonexistent-dk-site/'), redirects: REDIRECTS },
        });
        hooks['astro:build:done']!({ dir: pathToFileURL(`${out}/`), pages: [] });
      } finally {
        console.warn = warn;
      }
      return { warnings, out };
    }
    const stub = (out: string, from: string): boolean => existsSync(path.join(out, from, 'index.html'));

    it('off: warns once, naming each redirect and its draft target, and leaves their stubs out', () => {
      const { warnings, out } = build('off');
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('/plans/features/mission-alpha/ -> /plans/missions/mission-alpha/');
      expect(warnings[0]).toContain('/plans/features/mission-beta/ -> /plans/missions/mission-beta/');
      expect(warnings[0]).not.toContain('old-getting-started');
      expect(stub(out, '/plans/features/mission-alpha/')).toBe(false);
      expect(stub(out, '/plans/features/mission-beta/')).toBe(false);
      // The emptied directories go too; a redirect to a published page stays.
      expect(existsSync(path.join(out, 'plans'))).toBe(false);
      expect(stub(out, '/guides/old-getting-started/')).toBe(true);
    });

    it('on: no warning, and every stub is kept', () => {
      const { warnings, out } = build('on');
      expect(warnings).toEqual([]);
      for (const from of Object.keys(REDIRECTS)) expect(stub(out, from)).toBe(true);
    });

    it('never deletes a real page that sits at a withheld redirect path', () => {
      process.env[DK_PUBLISH_DRAFTS_ENV] = 'off';
      const { out } = build('off');
      const file = path.join(out, 'plans/features/mission-alpha/index.html');
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, '<!doctype html><title>A page</title>', 'utf8');
      const hooks = draftPublicationIntegration({
        docsDir: draftDocs(),
        base: '/doc-kitty',
        indexBasename: ['README', 'index'],
        shapeSidebar: true,
        pagination: true,
      }).hooks as unknown as Record<string, (arg: unknown) => void>;
      const warn = console.warn;
      console.warn = () => {};
      try {
        hooks['astro:config:setup']!({
          command: 'build',
          config: { root: new URL('file:///nonexistent-dk-site/'), redirects: REDIRECTS },
        });
        hooks['astro:build:done']!({ dir: pathToFileURL(`${out}/`), pages: [] });
      } finally {
        console.warn = warn;
      }
      expect(existsSync(file)).toBe(true);
    });

    it('routeOfTarget strips base, query and fragment; another site is not a route', () => {
      expect(routeOfTarget('/doc-kitty/plans/missions/mission-alpha/', '/doc-kitty')).toBe('/plans/missions/mission-alpha/');
      expect(routeOfTarget('/doc-kitty/plans?x=1#top', '/doc-kitty/')).toBe('/plans/');
      expect(routeOfTarget('/doc-kitty-two/plans/', '/doc-kitty')).toBe('/doc-kitty-two/plans/');
      expect(routeOfTarget('plans/', '')).toBe('/plans/');
      expect(routeOfTarget('https://example.test/plans/', '')).toBeNull();
    });

    it('redirectsToDrafts lists only redirects whose target is a draft route, sorted by old URL', () => {
      const drafts = new Set(['/plans/missions/mission-alpha/', '/plans/missions/mission-beta/']);
      expect(redirectsToDrafts(REDIRECTS, drafts, '/doc-kitty')).toEqual([
        { from: '/plans/features/mission-alpha/', route: '/plans/missions/mission-alpha/' },
        { from: '/plans/features/mission-beta/', route: '/plans/missions/mission-beta/' },
      ]);
      expect(redirectsToDrafts(undefined, drafts)).toEqual([]);
      expect(redirectsToDrafts(REDIRECTS, new Set(), '/doc-kitty')).toEqual([]);
    });

    it('redirectsToDrafts follows a chain to its terminus: old -> renamed -> draft withholds both hops', () => {
      const drafts = new Set(['/plans/missions/mission-alpha/']);
      const chained = {
        '/plans/older/mission-alpha/': '/doc-kitty/plans/features/mission-alpha/',
        '/plans/features/mission-alpha': '/doc-kitty/plans/missions/mission-alpha/',
      };
      expect(redirectsToDrafts(chained, drafts, '/doc-kitty')).toEqual([
        { from: '/plans/features/mission-alpha', route: '/plans/missions/mission-alpha/' },
        { from: '/plans/older/mission-alpha/', route: '/plans/missions/mission-alpha/' },
      ]);
    });

    it('redirectsToDrafts keeps a redirect whose target is a draft route that itself redirects to a published page', () => {
      // With drafts off the page at /plans/ is not built, so the redirect
      // declared at /plans/ is, and /old-plans/ -> /plans/ -> /roadmap/ works.
      const drafts = new Set(['/plans/']);
      const chained = { '/old-plans/': '/plans/', '/plans/': { destination: '/roadmap/' } };
      expect(redirectsToDrafts(chained, drafts)).toEqual([]);
      // The same first hop is withheld once the chain ends at a draft instead.
      expect(redirectsToDrafts(chained, new Set(['/plans/', '/roadmap/'])).map((r) => r.from)).toEqual([
        '/old-plans/',
        '/plans/',
      ]);
    });

    it('redirectsToDrafts terminates on a redirect loop and withholds none of it', () => {
      const drafts = new Set(['/a/', '/b/', '/c/']);
      expect(redirectsToDrafts({ '/a/': '/b/', '/b/': '/c/', '/c/': '/a/' }, drafts)).toEqual([]);
      expect(redirectsToDrafts({ '/self/': '/self/' }, new Set(['/self/']))).toEqual([]);
      // A redirect that leads into a loop has no terminus either.
      expect(redirectsToDrafts({ '/in/': '/a/', '/a/': '/b/', '/b/': '/a/' }, drafts)).toEqual([]);
    });
  });
});

describe('redirect-coverage gate with drafts off (FR-015)', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
  });
  const STUB = (to: string): string =>
    `<!doctype html>\n<title>Redirecting to: ${to}</title>\n<meta http-equiv="refresh" content="0;url=${to}">`;
  const DRAFTS = new Set(['/plans/missions/mission-alpha/']);
  const DECLARED = {
    '/plans/features/mission-alpha/': '/plans/missions/mission-alpha/',
    '/old-guide/': '/guides/start/',
    '/older-guide/': '/old-guide/',
  };
  /** A built output: one page, one live redirect, plus whatever the test adds. */
  function dist(extra: Record<string, string> = {}): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'dk-redirect-drafts-'));
    dirs.push(dir);
    const pages = { '/guides/start/': '<!doctype html><title>Start</title>', '/old-guide/': STUB('/guides/start/'), ...extra };
    for (const [url, html] of Object.entries(pages)) {
      const file = urlToDistFile(dir, url);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, html, 'utf8');
    }
    return dir;
  }
  const off = { publishDrafts: false, draftRoutes: DRAFTS, declaredRedirects: DECLARED };
  const BASELINE = ['/guides/start/', '/old-guide/', '/plans/features/mission-alpha/'];

  it('names an old URL whose declared redirect ends at a draft as unpublished, and passes', () => {
    const result = checkCoverage(dist(), BASELINE, undefined, off);
    expect(result.ok).toBe(true);
    expect(result.uncovered).toEqual([]);
    expect(result.unpublished.map((r) => [r.url, r.draftRoute])).toEqual([
      ['/plans/features/mission-alpha/', '/plans/missions/mission-alpha/'],
    ]);
  });

  it('accepts a baselined draft page itself as unpublished', () => {
    const result = checkCoverage(dist(), ['/plans/missions/mission-alpha/'], undefined, off);
    expect(result.ok).toBe(true);
    expect(result.unpublished).toHaveLength(1);
  });

  it('excuses nothing when drafts are published, or when no draft routes are given', () => {
    const on = checkCoverage(dist(), BASELINE, undefined, { ...off, publishDrafts: true });
    expect(on.ok).toBe(false);
    expect(on.uncovered.map((r) => r.url)).toEqual(['/plans/features/mission-alpha/']);
    expect(checkCoverage(dist(), BASELINE).ok).toBe(false);
    expect(checkCoverage(dist(), BASELINE, undefined, { ...off, draftRoutes: new Set() }).ok).toBe(false);
  });

  it('still fails an unresolved URL that does not lead to a draft', () => {
    const result = checkCoverage(dist(), [...BASELINE, '/never-built/'], undefined, off);
    expect(result.ok).toBe(false);
    expect(result.uncovered.map((r) => r.url)).toEqual(['/never-built/']);
    expect(result.unpublished).toHaveLength(1);
  });

  it('fails a stub that leads to an unbuilt draft: a dead stub is never the expected case', () => {
    const result = checkCoverage(
      dist({ '/plans/features/mission-alpha/': STUB('/plans/missions/mission-alpha/') }),
      BASELINE,
      undefined,
      off,
    );
    expect(result.ok).toBe(false);
    expect(result.unpublished).toEqual([]);
    expect(result.uncovered.map((r) => r.url)).toEqual(['/plans/features/mission-alpha/']);
    expect(result.deadStubs.map((r) => r.url)).toEqual(['/plans/features/mission-alpha/']);
  });

  it('fails a dead stub that no baselined URL covers, with drafts on too', () => {
    const result = checkCoverage(dist({ '/stray/': STUB('/nowhere/') }), ['/guides/start/']);
    expect(result.ok).toBe(false);
    expect(result.uncovered).toEqual([]);
    expect(result.deadStubs.map((r) => r.url)).toEqual(['/stray/']);
  });

  it('does not let the declared map stand in for a missing stub', () => {
    // `/older-guide/` is declared to reach a built page, but the output has no
    // stub for it: the URL is a 404 and no draft explains it.
    const result = checkCoverage(dist(), ['/older-guide/'], undefined, off);
    expect(result.ok).toBe(false);
    expect(result.uncovered.map((r) => r.url)).toEqual(['/older-guide/']);
  });

  describe('CLI', () => {
    const gate = path.resolve(import.meta.dirname, '../scripts/check-redirect-coverage.mjs');
    /** A docs tree with one draft, a declared map and a baseline next to a built output. */
    function site(): { args: string[]; dir: string } {
      const dir = dist();
      const docs = path.join(dir, '_docs');
      mkdirSync(path.join(docs, 'plans/missions'), { recursive: true });
      mkdirSync(path.join(docs, 'guides'), { recursive: true });
      writeFileSync(path.join(docs, 'plans/missions/mission-alpha.md'), '---\ntitle: A\ndoc_status: draft\n---\n');
      writeFileSync(path.join(docs, 'guides/start.md'), '---\ntitle: S\ndoc_status: active\n---\n');
      const declared = path.join(dir, '_redirects.json');
      writeFileSync(declared, JSON.stringify(DECLARED));
      const baseline = path.join(dir, '_baseline.txt');
      writeFileSync(baseline, `${BASELINE.join('\n')}\n`);
      return { dir, args: [gate, baseline, dir, '--docs', docs, '--declared-redirects', declared] };
    }
    const run = (args: string[], value: string) =>
      spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, [DK_PUBLISH_DRAFTS_ENV]: value } });

    it('off: exits 0 and names the unpublished URL with its draft', () => {
      const result = run(site().args, 'off');
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('/plans/features/mission-alpha/: draft /plans/missions/mission-alpha/');
      expect(result.stdout).toMatch(/2\/3 baselined URL\(s\) covered, 1 unpublished/);
    });

    it('on: the same output fails, because a published draft must resolve', () => {
      const result = run(site().args, 'on');
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('/plans/features/mission-alpha/: no page and no redirect');
    });

    it('off without --docs: nothing is excused, and the message names both missing flags', () => {
      const result = run(site().args.slice(0, 3), 'off');
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('--docs <docs-dir> and --declared-redirects <map-file> were not given');
    });

    it('off with --docs but without --declared-redirects: fails and names the missing flag', () => {
      const result = run(site().args.slice(0, 5), 'off');
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('/plans/features/mission-alpha/: no page and no redirect');
      expect(result.stderr).toContain('--declared-redirects <map-file> was not given');
      expect(result.stderr).not.toContain('--docs <docs-dir> and');
    });

    it('names no flag when both are given, or when drafts are on', () => {
      const { args, dir } = site();
      writeFileSync(path.join(dir, '_baseline.txt'), '/never-built/\n');
      expect(run(args, 'off').stderr).not.toContain('not given');
      expect(run(args.slice(0, 3), 'on').stderr).not.toContain('not given');
    });

    it('off: a stub into the unbuilt draft fails and is named as a dead stub', () => {
      const { args, dir } = site();
      const file = urlToDistFile(dir, '/plans/features/mission-alpha/');
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, STUB('/plans/missions/mission-alpha/'));
      const result = run(args, 'off');
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/1 redirect stub\(s\) in .* lead to a missing page/);
    });

    it('stops on an unrecognised setting value', () => {
      const result = run(site().args, 'maybe');
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('DK_PUBLISH_DRAFTS must be "on" or "off"');
    });
  });
});

describe('shapeSidebar with unpublished pages', () => {
  // What Starlight hands over when every page under plans/ was a filtered draft:
  // the registry group and its autogenerated subgroup, both without entries.
  const link = (label: string, href: string) =>
    ({ type: 'link', label, href, isCurrent: false, badge: undefined, attrs: {} }) as const;
  const group = (label: string, entries: unknown[]) =>
    ({ type: 'group', label, entries, collapsed: false, badge: undefined }) as never;
  const tree = [
    group('Guides', [link('Getting started', '/guides/getting-started/')]),
    group('Plans', [group('missions', [])]),
  ];

  it('drops a group left with no entries, and the parent that leaves empty', () => {
    const { sidebar, warnings } = shapeSidebar(tree, new Map(), {
      unpublishedDirs: ['plans', 'plans/missions'],
    });
    expect(sidebar.map((entry) => entry.label)).toEqual(['Guides']);
    expect(warnings).toEqual([]);
  });

  it('leaves the tree alone when nothing is unpublished', () => {
    const { sidebar } = shapeSidebar(tree, new Map(), {});
    expect(sidebar.map((entry) => entry.label)).toEqual(['Guides', 'Plans']);
  });
});

describe('check-links: links to unpublished drafts (T030)', () => {
  const GATE = path.resolve(import.meta.dirname, '../scripts/check-links.mjs');
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  /** A built-site tree (`…/example/docs`, so the gate treats it as a site root). */
  const tree = (pages: Record<string, string>): string => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dk-links-'));
    dirs.push(dir);
    const root = path.join(dir, 'example/docs');
    for (const [rel, text] of Object.entries(pages)) {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), text);
    }
    return root;
  };
  const md = (status: string | null, body: string, extra = ''): string =>
    `---\ntitle: T\n${status ? `doc_status: ${status}\n` : ''}${extra}---\n\n${body}\n`;
  const run = (root: string, setting?: string) => {
    const env = { ...process.env };
    delete env.DK_PUBLISH_DRAFTS;
    if (setting) env.DK_PUBLISH_DRAFTS = setting;
    return spawnSync('node', [GATE, root], { encoding: 'utf8', env });
  };

  const PAGES = {
    'README.md': md(null, 'Home, no status: the root is never a draft.'),
    'guides/README.md': md('active', 'See [the draft](/guides/wip/) and [ok](/guides/done/).'),
    'guides/done.md': md('active', 'Done.', 'related:\n  - guides/wip\n'),
    'guides/wip.md': md('draft', 'A draft may link anywhere: [home](/guides/done/).'),
    'guides/nostatus.md': md(null, 'No status is a draft; [it links](/guides/wip/) freely.'),
  };

  it('reports a published page linking or relating to a draft when drafts are off', () => {
    const res = run(tree(PAGES), 'off');
    expect(res.status).toBe(1);
    expect(res.stderr).toMatch(/guides\/README\.md: link points at a draft page.*→ \/guides\/wip\//);
    expect(res.stderr).toMatch(/guides\/done\.md: related ref points at a draft page.*→ guides\/wip/);
    // Only those two: draft pages are not held to it, and /guides/done/ is fine.
    expect(res.stderr.match(/points at a draft page/g)).toHaveLength(2);
  });

  it('accepts the same tree when drafts are published: stated, or by default', () => {
    const res = run(tree(PAGES), 'on');
    expect(res.status, res.stderr).toBe(0);
    const byDefault = run(tree(PAGES));
    expect(byDefault.status, byDefault.stderr).toBe(0);
    expect(byDefault.stdout).toContain('check-links: DK_PUBLISH_DRAFTS=on (from: default;');
  });

  it('accepts a link to the root page, which has no status but is never a draft', () => {
    const res = run(tree({ 'README.md': md(null, 'Home.'), 'a.md': md('active', '[home](/)') }), 'off');
    expect(res.status, res.stderr).toBe(0);
  });

  it('stops on an unrecognised setting value', () => {
    const res = run(tree(PAGES), 'maybe');
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('DK_PUBLISH_DRAFTS must be "on" or "off"');
  });
});

describe('one resolver for the build and its gates', () => {
  const SCRIPTS = path.resolve(import.meta.dirname, '../scripts');
  const dirs: string[] = [];
  const saved = { ...process.env };
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
    for (const name of [DK_PUBLISH_DRAFTS_ENV, DK_PUBLISH_DRAFTS_RESOLVED_ENV]) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });

  /**
   * A site whose only source for the setting is an env file: `<tmp>/example`
   * holds the Astro config, the env files, a docs tree (`example/docs`, so
   * check-links treats it as site-built) with one draft that a published page
   * links to, and a build output in which the draft page was not built.
   */
  function envFileSite(envFiles: Record<string, string>, config = 'export default {};\n') {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dk-one-resolver-'));
    dirs.push(tmp);
    const root = path.join(tmp, 'example');
    const docs = path.join(root, 'docs');
    const dist = path.join(root, 'dist');
    mkdirSync(path.join(docs, 'guides'), { recursive: true });
    mkdirSync(path.join(dist, 'guides/done'), { recursive: true });
    writeFileSync(path.join(root, 'astro.config.mjs'), config);
    for (const [name, text] of Object.entries(envFiles)) {
      mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      writeFileSync(path.join(root, name), text);
    }
    writeFileSync(path.join(docs, 'README.md'), '---\ntitle: Home\n---\n');
    writeFileSync(path.join(docs, 'guides/done.md'), '---\ntitle: D\ndoc_status: active\n---\n\n[wip](/guides/wip/)\n');
    writeFileSync(path.join(docs, 'guides/wip.md'), '---\ntitle: W\ndoc_status: draft\n---\n');
    writeFileSync(path.join(dist, 'guides/done/index.html'), '<html><body>done</body></html>');
    const baseline = path.join(root, 'url-baseline.txt');
    writeFileSync(baseline, '/guides/done/\n/guides/wip/\n');
    const declared = path.join(root, 'redirects.json');
    writeFileSync(declared, '{}');
    return { tmp, root, docs, dist, baseline, declared };
  }

  /** Run a gate with no draft setting in the process environment unless `value` is given. */
  const gate = (script: string, args: string[], value?: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env[DK_PUBLISH_DRAFTS_ENV];
    delete env[DK_PUBLISH_DRAFTS_RESOLVED_ENV];
    if (value !== undefined) env[DK_PUBLISH_DRAFTS_ENV] = value;
    return spawnSync('node', [path.join(SCRIPTS, script), ...args], { encoding: 'utf8', env });
  };

  /** What the integration records for a site root, with no value in the process environment. */
  const integration = (root: string, command = 'build'): string | undefined => {
    delete process.env[DK_PUBLISH_DRAFTS_ENV];
    delete process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV];
    const hook = draftPublicationIntegration({
      docsDir: path.join(root, 'docs'),
      base: '/',
      shapeSidebar: true,
      pagination: true,
    }).hooks['astro:config:setup'] as unknown as (arg: unknown) => void;
    hook({ command, config: { root: pathToFileURL(`${root}/`) } });
    return process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV];
  };

  // `off` is the value that differs from the default, so an env file that sets
  // it is what shows the file was read.
  const OFF_FROM_FILE = 'DK_PUBLISH_DRAFTS=off (from: env file;';
  const ON_BY_DEFAULT = 'DK_PUBLISH_DRAFTS=on (from: default;';
  const OFF_FILE = { '.env': 'DK_PUBLISH_DRAFTS=off\n' };

  it('resolveDraftPublication reads the env files of the site root and mode it is given', () => {
    const { root } = envFileSite({ '.env': 'DK_PUBLISH_DRAFTS=off\n', '.env.staging': 'DK_PUBLISH_DRAFTS=on\n' });
    expect(resolveDraftPublication(root, 'production', {})).toEqual({ publish: false, source: 'env file' });
    expect(resolveDraftPublication(root, 'staging', {})).toEqual({ publish: true, source: 'env file' });
    expect(resolveDraftPublication(root, 'production', { DK_PUBLISH_DRAFTS: 'on' })).toEqual({
      publish: true,
      source: 'process environment',
    });
    expect(resolveDraftPublication(path.join(root, 'docs'), 'production', {})).toEqual({
      publish: true,
      source: 'default',
    });
  });

  it('findSiteRoot is the nearest directory with an Astro config, else the fallback', () => {
    const { tmp, root, dist } = envFileSite({});
    expect(findSiteRoot(dist)).toBe(root);
    expect(findSiteRoot(path.join(dist, 'guides/done'))).toBe(root);
    expect(findSiteRoot(root)).toBe(root);
    expect(findSiteRoot(tmp, '/some/fallback')).toBe('/some/fallback');
  });

  it('takeSiteFlags removes --site-root and --mode and rejects a flag without a value', () => {
    expect(takeSiteFlags(['a', '--site-root', 'site', 'b', '--mode', 'staging', '--docs', 'd'])).toEqual({
      siteRoot: 'site',
      mode: 'staging',
      rest: ['a', 'b', '--docs', 'd'],
    });
    expect(takeSiteFlags(['a'])).toEqual({ rest: ['a'] });
    expect(() => takeSiteFlags(['a', '--mode'])).toThrow('--mode needs a value');
    expect(() => takeSiteFlags(['--site-root', '--mode', 'x'])).toThrow('--site-root needs a value');
  });

  it('the gate summary names the value, its source, the site root and the mode', () => {
    const { root, dist } = envFileSite(OFF_FILE);
    const resolved = resolveDraftPublicationForGate({ checkedDir: dist, env: {} });
    expect(resolved).toMatchObject({ publish: false, source: 'env file', siteRoot: root, mode: 'production' });
    expect(resolved.summary).toContain(OFF_FROM_FILE);
    expect(resolved.summary).toContain('mode: production)');
  });

  it('an env-file-only value: the integration builds with it', () => {
    const { root } = envFileSite(OFF_FILE);
    expect(integration(root)).toBe('off');
    // Without the file the same site builds its drafts: the default.
    expect(integration(envFileSite({}).root)).toBe('on');
  });

  it('vite.envDir and --mode pick the env file the integration reads (SC-003)', () => {
    const { root } = envFileSite({ 'env/.env': 'DK_PUBLISH_DRAFTS=off\n', 'env/.env.staging': 'DK_PUBLISH_DRAFTS=on\n' });
    const argv = process.argv;
    const run = (args: string[]): { resolved: string | undefined; unpublished: string[] } => {
      process.argv = [...argv, ...args];
      try {
        delete process.env[DK_PUBLISH_DRAFTS_ENV];
        const state = createBuildState();
        const hook = draftPublicationIntegration(
          { docsDir: path.join(root, 'docs'), base: '/', shapeSidebar: true, pagination: true },
          state,
        ).hooks['astro:config:setup'] as unknown as (arg: unknown) => void;
        hook({ command: 'build', config: { root: pathToFileURL(`${root}/`), vite: { envDir: 'env' } } });
        return { resolved: process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV], unpublished: [...state.unpublishedPaths] };
      } finally {
        process.argv = argv;
      }
    };
    // `.env.staging` in `env/` turns drafts on, so the draft page is emitted ...
    expect(run(['--mode', 'staging'])).toEqual({ resolved: 'on', unpublished: [] });
    // ... and without the flag the production mode reads `env/.env`, which turns them off.
    expect(run([])).toEqual({ resolved: 'off', unpublished: ['guides/wip.md'] });
  });

  it('every gate reads vite.envDir from the config it evaluates, with no flag; --env-dir overrides (FR-010a, #173)', () => {
    const site = envFileSite({ 'env/.env': 'DK_PUBLISH_DRAFTS=off\n' }, "export default { vite: { envDir: 'env' } };\n");
    const links = gate('check-links.mjs', [site.docs]);
    expect(links.stdout).toContain(`check-links: ${OFF_FROM_FILE}`);
    const covArgs = [site.baseline, site.dist, '--declared-redirects', site.declared];
    // redirect-coverage reads it with --docs and without; assert-build-artifacts without any flag.
    expect(gate('check-redirect-coverage.mjs', [...covArgs, '--docs', site.docs]).stdout).toContain(
      `redirect-coverage: ${OFF_FROM_FILE}`,
    );
    for (const [script, args, target] of [
      ['check-redirect-coverage.mjs', covArgs, 'redirect-coverage'],
      ['assert-build-artifacts.mjs', [site.dist], 'assert-build-artifacts'],
    ] as const) {
      expect(gate(script, [...args]).stdout, `${script} evaluates the config`).toContain(`${target}: ${OFF_FROM_FILE}`);
      expect(gate(script, [...args, '--env-dir', 'env']).stdout, script).toContain(`${target}: ${OFF_FROM_FILE}`);
      // `--env-dir false` is "no env files": the default applies, whatever the config says.
      expect(gate(script, [...args, '--env-dir', 'false']).stdout, script).toContain(ON_BY_DEFAULT);
    }
    // Vite's `envFile: false` also means no env files; the evaluating gate follows it.
    const legacy = envFileSite({ '.env': 'DK_PUBLISH_DRAFTS=off\n' }, 'export default { vite: { envFile: false } };\n');
    expect(gate('assert-build-artifacts.mjs', [legacy.dist]).stdout).toContain(ON_BY_DEFAULT);
  });

  it('a gate follows an envDir set in an imported base config, where a text search found nothing (#173)', () => {
    const site = envFileSite(
      { 'env/.env': 'DK_PUBLISH_DRAFTS=off\n' },
      "import base from './astro.base.mjs';\nexport default { ...base };\n",
    );
    writeFileSync(path.join(site.root, 'astro.base.mjs'), "export default { vite: { envDir: 'env' } };\n");
    const covArgs = [site.baseline, site.dist, '--declared-redirects', site.declared];
    expect(gate('assert-build-artifacts.mjs', [site.dist]).stdout).toContain(`assert-build-artifacts: ${OFF_FROM_FILE}`);
    expect(gate('check-redirect-coverage.mjs', covArgs).stdout).toContain(`redirect-coverage: ${OFF_FROM_FILE}`);
  });

  it('a config that will not evaluate fails the gates closed (exit 2); --env-dir on the same site passes (#173)', () => {
    const site = envFileSite({ 'env/.env': 'DK_PUBLISH_DRAFTS=off\n' }, "throw new Error('boom');\n");
    const covArgs = [site.baseline, site.dist, '--declared-redirects', site.declared];
    for (const [script, args, target] of [
      ['check-redirect-coverage.mjs', covArgs, 'redirect-coverage'],
      ['assert-build-artifacts.mjs', [site.dist], 'assert-build-artifacts'],
    ] as const) {
      const refused = gate(script, [...args]);
      expect(refused.status, `${script} fails closed`).toBe(2);
      expect(refused.stderr).toMatch(/could not evaluate .*astro\.config\.mjs \(.*boom.*\)\..*--env-dir <dir\|false>/);
      // Same fixture, positive control: the flag skips evaluation.
      expect(gate(script, [...args, '--env-dir', 'env']).stdout, script).toContain(`${target}: ${OFF_FROM_FILE}`);
    }
  });

  it('check-links refuses a root whose site config is not the one evaluated for it (fail closed)', () => {
    const site = envFileSite({ 'env/.env': 'DK_PUBLISH_DRAFTS=off\n' }, "export default { vite: { envDir: 'env' } };\n");
    // The nested docs tree has no config of its own: its site config sits above it, and sets envDir.
    const outer = path.join(site.tmp, 'outer');
    mkdirSync(path.join(outer, 'nested', 'docs'), { recursive: true });
    writeFileSync(path.join(outer, 'astro.config.mjs'), "export default { vite: { envDir: 'env' } };\n");
    writeFileSync(path.join(outer, 'nested', 'docs', 'README.md'), '---\ntitle: Home\n---\n');
    const nested = path.join(outer, 'nested', 'docs');
    const twoRoots = gate('check-links.mjs', ['--strict', site.docs, nested]);
    expect(twoRoots.status, twoRoots.stdout).toBe(2);
    expect(twoRoots.stderr).toMatch(/built by .*outer.astro\.config\.mjs.*--env-dir <dir\|false>/);
    // Positive control, same roots: --env-dir decides, so nothing is left to vouch for.
    const decided = gate('check-links.mjs', ['--strict', site.docs, nested, '--env-dir', 'env']);
    expect(decided.stderr).not.toContain('built by');
    // Exit 1 is the fixture's own draft link (done.md -> wip), not a refusal: nothing else is wrong.
    expect(decided.status).toBe(1);
    expect(decided.stderr).toContain('link points at a draft page');
    expect(decided.stderr).toContain('1 link problem(s) in 1 file(s)');
  });

  it('an env-file-only value: the redirect-coverage gate sees what the integration saw', () => {
    const { root, docs, dist, baseline, declared } = envFileSite(OFF_FILE);
    expect(integration(root)).toBe('off');
    const args = (site: { baseline: string; dist: string; docs: string; declared: string }): string[] => [
      site.baseline,
      site.dist,
      '--docs',
      site.docs,
      '--declared-redirects',
      site.declared,
    ];
    const res = gate('check-redirect-coverage.mjs', args({ baseline, dist, docs, declared }));
    expect(res.stdout).toContain(`redirect-coverage: ${OFF_FROM_FILE}`);
    // With drafts off, the unbuilt draft page is reported as unpublished.
    expect(res.status, res.stderr).toBe(0);
    expect(res.stdout).toContain('/guides/wip/');
    // The same site with no env file publishes drafts, so the unbuilt draft fails.
    const byDefault = gate('check-redirect-coverage.mjs', args(envFileSite({})));
    expect(byDefault.stdout).toContain(`redirect-coverage: ${ON_BY_DEFAULT}`);
    expect(byDefault.status).toBe(1);
    expect(byDefault.stderr).toContain('/guides/wip/: no page and no redirect');
  });

  it('an env-file-only value: check-links sees what the integration saw', () => {
    const { root, docs } = envFileSite(OFF_FILE);
    expect(integration(root)).toBe('off');
    const res = gate('check-links.mjs', [docs]);
    expect(res.stdout).toContain(`check-links: ${OFF_FROM_FILE}`);
    // With drafts off, a published page that links to a draft is reported.
    expect(res.status).toBe(1);
    // The same tree with no env file publishes drafts, and the link is accepted.
    const byDefault = gate('check-links.mjs', [envFileSite({}).docs]);
    expect(byDefault.stdout).toContain(`check-links: ${ON_BY_DEFAULT}`);
    expect(byDefault.status, byDefault.stderr).toBe(0);
  });

  it('an env-file-only value: assert-build-artifacts sees what the integration saw', () => {
    const { root, dist } = envFileSite(OFF_FILE);
    expect(integration(root)).toBe('off');
    // The fixture is not a full build, so the gate fails later; its first line is the resolution.
    const res = gate('assert-build-artifacts.mjs', [dist]);
    expect(res.stdout.split('\n')[0]).toContain(`assert-build-artifacts: ${OFF_FROM_FILE}`);
    const byDefault = gate('assert-build-artifacts.mjs', [envFileSite({}).dist]);
    expect(byDefault.stdout.split('\n')[0]).toContain(`assert-build-artifacts: ${ON_BY_DEFAULT}`);
  });

  it('the process environment still wins over the env file, in the build and in every gate', () => {
    const { root, docs, dist, baseline, declared } = envFileSite(OFF_FILE);
    const ON = 'DK_PUBLISH_DRAFTS=on (from: process environment;';
    process.env[DK_PUBLISH_DRAFTS_ENV] = 'on';
    const hook = draftPublicationIntegration({ docsDir: docs, base: '/', shapeSidebar: true, pagination: true })
      .hooks['astro:config:setup'] as unknown as (arg: unknown) => void;
    hook({ command: 'build', config: { root: pathToFileURL(`${root}/`) } });
    expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('on');

    const coverage = gate(
      'check-redirect-coverage.mjs',
      [baseline, dist, '--docs', docs, '--declared-redirects', declared],
      'on',
    );
    expect(coverage.stdout).toContain(`redirect-coverage: ${ON}`);
    expect(coverage.status).toBe(1);
    expect(coverage.stderr).toContain('/guides/wip/: no page and no redirect');
    const links = gate('check-links.mjs', [docs], 'on');
    expect(links.stdout).toContain(`check-links: ${ON}`);
    expect(links.status, links.stderr).toBe(0);
    expect(gate('assert-build-artifacts.mjs', [dist], 'on').stdout).toContain(`assert-build-artifacts: ${ON}`);
  });

  it('--site-root and --mode pick the env files when the checked directory is outside the site', () => {
    const { root, baseline, declared, docs } = envFileSite({ '.env.staging': 'DK_PUBLISH_DRAFTS=off\n' });
    const elsewhere = mkdtempSync(path.join(tmpdir(), 'dk-out-'));
    dirs.push(elsewhere);
    mkdirSync(path.join(elsewhere, 'guides/done'), { recursive: true });
    writeFileSync(path.join(elsewhere, 'guides/done/index.html'), '<html></html>');
    const args = [baseline, elsewhere, '--docs', docs, '--declared-redirects', declared];
    expect(gate('check-redirect-coverage.mjs', args).stdout).toContain(ON_BY_DEFAULT);
    const staged = gate('check-redirect-coverage.mjs', [...args, '--site-root', root, '--mode', 'staging']);
    expect(staged.stdout).toContain(OFF_FROM_FILE);
    expect(staged.stdout).toContain('mode: staging)');
    expect(gate('check-redirect-coverage.mjs', [...args, '--site-root']).status).toBe(2);
    expect(gate('assert-build-artifacts.mjs', [elsewhere, '--astro-config']).status).toBe(2);
  });

  it('the development env file reaches the dev server only, so a gate in the default mode ignores it', () => {
    const { root, docs } = envFileSite({ '.env.development': 'DK_PUBLISH_DRAFTS=off\n' });
    expect(integration(root, 'dev')).toBe('off');
    expect(integration(root, 'build')).toBe('on');
    expect(gate('check-links.mjs', [docs]).stdout).toContain(ON_BY_DEFAULT);
    expect(gate('check-links.mjs', [docs, '--mode', 'development']).stdout).toContain(OFF_FROM_FILE);
  });
});

describe('one draft predicate, and the site root is never a draft', () => {
  it('isDraftEntry exempts the root page, with or without a status', () => {
    expect(isDraftEntry({ id: ROOT_ENTRY_ID, data: {} })).toBe(false);
    expect(isDraftEntry({ id: ROOT_ENTRY_ID, data: { doc_status: 'draft' } })).toBe(false);
    expect(isDraftEntry({ id: 'guides/wip', data: {} })).toBe(true);
    expect(isDraftEntry({ id: 'guides/wip', data: { doc_status: 'draft' } })).toBe(true);
    expect(isDraftEntry({ id: 'guides/done', data: { doc_status: 'active' } })).toBe(false);
  });

  it('the Head carrier decides "draft" with isDraftEntry, so a root page is never noindex', () => {
    const head = readFileSync(path.resolve(import.meta.dirname, '../components/Head.astro'), 'utf8');
    const frontmatter = head.slice(0, head.indexOf('\n---', 3));
    expect(frontmatter).toMatch(/const isDraft = isDraftEntry\(entry\b/);
    expect(head).toMatch(/\{isDraft && <meta name="robots" content="noindex" \/>\}/);
  });
});

describe('defineDocKittyIntegrations: internal env handoffs across two configs in one process', () => {
  // Internal names are restored by the shared helper; only the ADOPTER's own
  // DK_PUBLISH_DRAFTS (not an internal handoff) is saved/restored by hand.
  restoreInternalEnv();
  const adopterDrafts = process.env.DK_PUBLISH_DRAFTS;
  afterEach(() => {
    if (adopterDrafts === undefined) delete process.env.DK_PUBLISH_DRAFTS;
    else process.env.DK_PUBLISH_DRAFTS = adopterDrafts;
  });

  /** Define a config and return the named integration's `astro:config:setup` runner. */
  const define = (options: Partial<DocKittyOptions>) => {
    const integrations = docKittyIntegrations(defineDocKittyIntegrations({ title: 'Docs', ...options } as DocKittyOptions));
    return (name: string, ctx: Record<string, unknown>) => {
      const hook = integrations.find((i) => i.name === name)?.hooks?.['astro:config:setup'] as (c: unknown) => void;
      hook({ command: 'build', updateConfig: () => {}, addWatchFile: () => {}, logger: { warn: () => {}, info: () => {} }, ...ctx });
    };
  };

  it("a later config does not inherit the earlier config's resolved drafts setting or scenario route (#167)", () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dk-env-owner-'));
    try {
      mkdirSync(path.join(dir, 'src', 'pages', 'api'), { recursive: true });
      writeFileSync(path.join(dir, 'src', 'pages', 'api', 'scenarios.json.ts'), 'export const GET = () => new Response();\n');
      const root = pathToFileURL(`${dir}${path.sep}`);
      const srcDir = pathToFileURL(`${dir}${path.sep}src${path.sep}`);
      const results = { report: 'tests/fixtures/gherkin/results/messages.ndjson', root: 'tests/fixtures/gherkin/results' };

      // Config A: drafts withheld, an own scenario route mounted.
      process.env.DK_PUBLISH_DRAFTS = 'off';
      const a = define({ gherkin: { results } } as Partial<DocKittyOptions>);
      a('doc-kitty:draft-publication', { config: { root } });
      a('doc-kitty:gherkin-fence', { config: { root, srcDir } });
      expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('off');
      expect(process.env[DK_GHERKIN_ROUTE_ENV]).toBe('src/pages/api/scenarios.json.ts');

      // Config B, defined in the same process: nothing of A's survives its definition...
      delete process.env.DK_PUBLISH_DRAFTS;
      const b = define({});
      // Config B republishes only what it owns at define time; every other owned
      // name is cleared, so a future internal name is covered automatically.
      const republished = [DK_INDEX_BASENAME_ENV, DK_DOCS_ROOT_ENV, DK_PLANTUML_ALLOW_EXTERNAL_RESOLVED_ENV, DK_CHROME_OPTIONS_ENV, DK_PDF_OPTIONS_ENV];
      for (const name of INTERNAL_ENV_NAMES) {
        if (republished.includes(name)) expect(process.env[name], name).toBeDefined();
        else expect(process.env[name], name).toBeUndefined();
      }
      // ...and B's own setup records B's value.
      b('doc-kitty:draft-publication', { config: { root } });
      expect(process.env[DK_PUBLISH_DRAFTS_RESOLVED_ENV]).toBe('on');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a later config's route-shaping module carries none of the earlier config's withheld drafts (#115)", () => {
    const docsDir = path.resolve(import.meta.dirname, '../../example/docs');
    const root = new URL('file:///nonexistent-dk-site/');
    const virtualModule = (options: Partial<DocKittyOptions>, drafts: 'on' | 'off') => {
      process.env.DK_PUBLISH_DRAFTS = drafts;
      const integrations = docKittyIntegrations(defineDocKittyIntegrations({ title: 'Docs', docsDir, ...options } as DocKittyOptions));
      let plugin: { load: (id: string) => string | null } | undefined;
      const run = (name: string) => {
        const hook = integrations.find((i) => i.name === name)?.hooks?.['astro:config:setup'] as (c: unknown) => void;
        // `injectRoute` as Astro passes it: the example has a paged hub (#342), so the
        // route-shaping hook mounts the listing route.
        hook({ command: 'build', config: { root }, injectRoute: () => {}, updateConfig: (c: { vite?: { plugins?: unknown[] } }) => { plugin = c.vite?.plugins?.[0] as typeof plugin; } });
      };
      run('doc-kitty:draft-publication');
      run('doc-kitty:route-shaping');
      return () => {
        const source = plugin!.load(`\0${ROUTE_SHAPING_MODULE_ID}`) as string;
        return JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)) as { unpublishedDirs: string[] };
      };
    };

    const a = virtualModule({}, 'off');
    const b = virtualModule({}, 'on');
    // B publishes drafts, so its payload withholds nothing, whatever A set up first...
    expect(b().unpublishedDirs).toEqual([]);
    // ...and A, loaded after B was set up, still carries its own withheld drafts.
    expect(a().unpublishedDirs).toContain('presentations/draft-preview');
  });
});
