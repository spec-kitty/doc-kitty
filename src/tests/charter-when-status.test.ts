/**
 * #465 / ADR-0088 — `required_fields.when_status`: a charter makes a field
 * required when a page has a given `doc_status` (Wayfinder's ADR-0001 rule:
 * an `active` page must carry `verified`).
 *
 *  - the pure core parses it, failing closed on bad input, naming the key;
 *  - without the key, the resolved and effective charter keep their old shape;
 *  - the standalone gate (`validate()` and the CLI) and the build
 *    (`docKittyDocsLoader`, fed through the real `docKittyFields` schema) reach
 *    the same verdict on the same pages.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { z } from 'zod';
import {
  missingStatusFields,
  parseCharter,
  parseRequiredFields,
  statusFieldProblem,
  STATUS_GOVERNABLE_FIELDS,
} from '../lib/vocabulary-core.mjs';
import { resolveGovernance } from '../lib/vocabulary-loader.mjs';
import { computeEffectiveCharter } from '../lib/effective-charter.mjs';
import { validate } from '../scripts/validate-frontmatter.mjs';
import { docKittyDocsLoader, docKittyFields } from '../lib/schema.js';
import { restoreInternalEnv } from './helpers/restore-internal-env';

const validatorPath = fileURLToPath(new URL('../scripts/validate-frontmatter.mjs', import.meta.url));

const RULE = 'required_fields:\n  when_status:\n    active: [verified]\n';

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

/** A docs root on disk: `files` maps a docs-relative path to its contents. */
function docsTree(files: Record<string, string>): { root: string; docs: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'dk-when-status-'));
  dirs.push(root);
  const docs = path.join(root, 'docs');
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(docs, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, text, 'utf8');
  }
  return { root, docs };
}

function page(fields: Record<string, unknown>): string {
  return matter.stringify('Body.\n', {
    title: 'A page',
    description: 'A page that exists to exercise the per-status required-field rule.',
    updated: '2026-12-01T00:00:00Z',
    kind: 'Reference',
    ...fields,
  });
}

const VERIFIED = [{ by: 'human:architect', at: '2026-12-01T00:00:00Z' }];

describe('parseRequiredFields — when_status (core)', () => {
  it('is absent from the policy when the key is absent: the pre-ADR-0088 shape', () => {
    expect(parseRequiredFields(undefined, 'c')).toEqual({
      required: ['title', 'description', 'doc_status', 'updated', 'kind'],
      floor: ['title'],
    });
    expect(parseRequiredFields({ optional: ['kind'] }, 'c')).not.toHaveProperty('whenStatus');
    expect(parseCharter('required_fields:\n  optional: [kind]\n').requiredFields).not.toHaveProperty('whenStatus');
  });

  it('parses a status → fields mapping: statuses sorted, fields deduplicated in authored order', () => {
    const policy = parseRequiredFields(
      { when_status: { deprecated: ['related'], active: ['verified', 'authors', 'verified'] } },
      'c',
    );
    expect(policy.whenStatus).toEqual({ active: ['verified', 'authors'], deprecated: ['related'] });
    expect(Object.keys(policy.whenStatus!)).toEqual(['active', 'deprecated']);
  });

  it('accepts a status the charter adds, and composes with `optional`', () => {
    const charter = parseCharter(
      'statuses:\n  add: [approved]\nrequired_fields:\n  optional: [updated]\n  when_status:\n    approved: [verified, updated]\n',
    );
    expect(charter.requiredFields.required).not.toContain('updated');
    expect(charter.requiredFields.whenStatus).toEqual({ approved: ['verified', 'updated'] });
  });

  const BAD: { name: string; body: string; message: RegExp }[] = [
    { name: 'a list instead of a mapping', body: 'required_fields:\n  when_status: [active]\n', message: /"required_fields\.when_status" must be a mapping/ },
    { name: 'a scalar instead of a mapping', body: 'required_fields:\n  when_status: active\n', message: /"required_fields\.when_status" must be a mapping/ },
    { name: 'an unknown status', body: 'required_fields:\n  when_status:\n    approved: [verified]\n', message: /"required_fields\.when_status\.approved" names an unknown status/ },
    { name: 'a scalar field list', body: 'required_fields:\n  when_status:\n    active: verified\n', message: /"required_fields\.when_status\.active" must be a list of field names/ },
    { name: 'a non-string field', body: 'required_fields:\n  when_status:\n    active: [{ by: x }]\n', message: /"required_fields\.when_status\.active" entries must be strings/ },
    { name: 'a field no page can carry', body: 'required_fields:\n  when_status:\n    active: [verifed]\n', message: /"required_fields\.when_status\.active" names field "verifed"/ },
    { name: 'a field the build fills with a default', body: 'required_fields:\n  when_status:\n    active: [doc_status]\n', message: /names field "doc_status"/ },
  ];
  for (const { name, body, message } of BAD) {
    it(`fails at load, naming the key, on ${name}`, () => {
      expect(() => parseCharter(body, '_meta/charter.yaml')).toThrow(message);
      expect(() => parseCharter(body, '_meta/charter.yaml')).toThrow(/^_meta\/charter\.yaml: /);
    });
  }
});

describe('missingStatusFields', () => {
  const rule = { active: ['verified'], draft: ['authors'] };
  it('finds a field that is absent, null, blank, an empty list or an empty mapping', () => {
    for (const verified of [undefined, null, '', ' \t\n', [], {}]) {
      expect(missingStatusFields({ doc_status: 'active', verified }, rule)).toEqual({ status: 'active', fields: ['verified'] });
    }
    expect(missingStatusFields({ doc_status: 'active', verified: VERIFIED }, rule).fields).toEqual([]);
  });
  it('reads an absent doc_status as draft, as the build schema defaults it', () => {
    expect(missingStatusFields({}, rule)).toEqual({ status: 'draft', fields: ['authors'] });
  });
  it('finds nothing without a rule, or for a status the rule does not name', () => {
    expect(missingStatusFields({ doc_status: 'active' }, undefined).fields).toEqual([]);
    expect(missingStatusFields({ doc_status: 'deprecated' }, rule).fields).toEqual([]);
    expect(missingStatusFields({ doc_status: 'toString' }, rule).fields).toEqual([]);
  });
});

describe('the governable field set matches the build schema (parity guard)', () => {
  const build = z.object(docKittyFields);
  const DEFAULTED = ['doc_status', 'sidebar', 'agent'];

  it('is `title` plus every docKittyFields key except the defaulted ones', () => {
    const expected = ['title', ...Object.keys(docKittyFields).filter((k) => !DEFAULTED.includes(k))];
    expect([...STATUS_GOVERNABLE_FIELDS].sort()).toEqual(expected.sort());
  });

  it('every governable schema field stays absent in the build output when the page omits it', () => {
    const out = build.parse({ description: 'x' }) as Record<string, unknown>;
    for (const field of STATUS_GOVERNABLE_FIELDS) {
      if (field === 'title' || field === 'description') continue;
      expect(out[field], field).toBeUndefined();
    }
    for (const field of DEFAULTED) expect(out[field], field).toBeDefined();
  });
});

describe('without when_status, governance keeps its old shape (byte-identical)', () => {
  it('resolveGovernance and the effective charter carry no whenStatus key', () => {
    const { docs } = docsTree({ '_meta/charter.yaml': 'required_fields:\n  optional: [kind]\n' });
    expect(resolveGovernance(docs, { emitDeprecation: false }).requiredFields).toEqual({
      required: ['title', 'description', 'doc_status', 'updated'],
      floor: ['title'],
    });
    expect(JSON.stringify(computeEffectiveCharter(docs).requiredFields)).toBe(
      '{"required":["title","description","doc_status","updated"],"floor":["title"]}',
    );
  });

  it('with the key, both carry it', () => {
    const { docs } = docsTree({ '_meta/charter.yaml': RULE });
    expect(resolveGovernance(docs, { emitDeprecation: false }).requiredFields.whenStatus).toEqual({ active: ['verified'] });
    expect(computeEffectiveCharter(docs).requiredFields.whenStatus).toEqual({ active: ['verified'] });
  });
});

// The parity table: each row is one page; the gate and the build must agree.
const STAMP = { by: 'doc-kitty-gherkin/9.9.9', at: '2026-12-01T00:00:00Z' };
// A consumer that sets `gherkin.section` narrows the producer's scope to it.
const NARROWED = { 'doc-kitty-gherkin': { type: 'section' as const, section: 'behaviour' } };
const ROWS: {
  name: string;
  rel: string;
  fields: Record<string, unknown>;
  rejects: boolean;
  /** The field the charter requires for `active`; `verified` unless named. */
  field?: string;
  scopes?: Record<string, { type: 'section'; section: string }>;
}[] = [
  { name: 'active without verified', rel: 'guides/approved.md', fields: { doc_status: 'active' }, rejects: true },
  { name: 'active with an empty verified list', rel: 'guides/empty.md', fields: { doc_status: 'active', verified: [] }, rejects: true },
  { name: 'active with verified', rel: 'guides/ok.md', fields: { doc_status: 'active', verified: VERIFIED }, rejects: false },
  { name: 'active with a whitespace-only okf_version', rel: 'guides/blank.md', fields: { doc_status: 'active', okf_version: '  ' }, field: 'okf_version', rejects: true },
  { name: 'active with one bare verified mapping', rel: 'guides/bare.md', fields: { doc_status: 'active', verified: VERIFIED[0] }, rejects: false },
  { name: 'draft without verified', rel: 'guides/wip.md', fields: { doc_status: 'draft' }, rejects: false },
  { name: 'a generated glossary page (exempt)', rel: 'glossary/terms.md', fields: { doc_status: 'active', kind: 'Glossary' }, rejects: false },
  { name: 'a stamped page inside the narrowed gherkin section (exempt)', rel: 'behaviour/f.md', fields: { doc_status: 'active', generated: STAMP }, rejects: false, scopes: NARROWED },
  { name: 'a stamped page outside the narrowed gherkin section', rel: 'guides/f.md', fields: { doc_status: 'active', generated: STAMP }, rejects: true, scopes: NARROWED },
];

describe('the gate: validate() with whenStatus', () => {
  for (const row of ROWS) {
    it(`${row.name}: ${row.rejects ? 'rejects' : 'accepts'}`, () => {
      const data = matter(page(row.fields)).data;
      const { problems } = validate(row.rel, data, undefined, undefined, {
        whenStatus: { active: [row.field ?? 'verified'] },
        producerScopes: row.scopes,
      });
      if (row.rejects) expect(problems).toEqual([statusFieldProblem(row.field ?? 'verified', 'active')]);
      else expect(problems).toEqual([]);
    });
  }

  it('the problem names the field and the status', () => {
    expect(statusFieldProblem('verified', 'active')).toBe(
      '`verified`: required when `doc_status` is `active` (charter required_fields.when_status)',
    );
  });

  it('the CLI fails the page, naming it, when the charter declares the rule', () => {
    const { docs } = docsTree({
      '_meta/charter.yaml': RULE,
      'README.md': page({ doc_status: 'active', verified: VERIFIED, okf_version: '0.2' }),
      'guides/approved.md': page({ doc_status: 'active' }),
      'guides/ok.md': page({ doc_status: 'active', verified: VERIFIED }),
    });
    const res = spawnSync('node', [validatorPath, docs], { encoding: 'utf8' });
    const out = `${res.stdout}${res.stderr}`;
    expect(res.status).toBe(1);
    expect(out).toContain('guides/approved.md');
    expect(out).toContain(statusFieldProblem('verified', 'active'));
    expect(out).not.toContain('guides/ok.md');
  });

  it('the CLI fails closed at charter load on a bad rule, naming the key', () => {
    const { docs } = docsTree({
      '_meta/charter.yaml': 'required_fields:\n  when_status:\n    approved: [verified]\n',
      'guides/ok.md': page({ doc_status: 'active' }),
    });
    const res = spawnSync('node', [validatorPath, docs], { encoding: 'utf8' });
    expect(res.status).toBe(1);
    expect(`${res.stdout}${res.stderr}`).toContain('"required_fields.when_status.approved" names an unknown status');
  });
});

describe('the build: docKittyDocsLoader with the charter rule', () => {
  restoreInternalEnv();
  const build = z.object(docKittyFields);
  const digestOf = (text: string): string => createHash('sha1').update(text).digest('hex');
  type Entry = { id: string; data: Record<string, unknown>; digest?: string; filePath?: string };

  /** Load a docs tree through the loader, parsing frontmatter with the real build schema. */
  async function load(
    files: Record<string, string>,
    seeded: Entry[] = [],
    producerScopes?: Record<string, { type: 'section'; section: string }>,
  ): Promise<Map<string, Entry>> {
    const { root, docs } = docsTree(files);
    const entries = new Map<string, Entry>(seeded.map((e) => [e.id, e]));
    const store = {
      get: (id: string) => entries.get(id),
      has: (id: string) => entries.has(id),
      keys: () => [...entries.keys()],
      values: () => [...entries.values()],
      entries: () => [...entries.entries()],
      delete: (id: string) => void entries.delete(id),
      clear: () => entries.clear(),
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
      config: { root: pathToFileURL(`${root}/`), srcDir: pathToFileURL(`${root}/src/`), legacy: { collections: false } },
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
      parseData: async ({ data }: { data: Record<string, unknown> }) => build.parse(data),
      generateDigest: digestOf,
      entryTypes: new Map([
        ['.md', { getEntryInfo: async ({ contents }: { contents: string }) => {
          const parsed = matter(contents);
          return { data: parsed.data, body: parsed.content };
        } }],
      ]),
    };
    const loader = docKittyDocsLoader({ base: docs, producerScopes });
    await loader.load(context as unknown as Parameters<typeof loader.load>[0]);
    return entries;
  }

  for (const row of ROWS) {
    it(`${row.name}: the build ${row.rejects ? 'rejects' : 'accepts'}, as the gate does`, async () => {
      const rule = `required_fields:\n  when_status:\n    active: [${row.field ?? 'verified'}]\n`;
      const files = { '_meta/charter.yaml': rule, [row.rel]: page(row.fields) };
      const run = load(files, [], row.scopes);
      if (row.rejects) {
        await expect(run).rejects.toThrow(`docs/${row.rel}: ${statusFieldProblem(row.field ?? 'verified', 'active')}`);
      } else {
        await expect(run).resolves.toBeDefined();
      }
    });
  }

  it('lists every violation in one error', async () => {
    const run = load({
      '_meta/charter.yaml': RULE,
      'guides/a.md': page({ doc_status: 'active' }),
      'guides/b.md': page({ doc_status: 'active' }),
    });
    await expect(run).rejects.toThrow(/2 required field\(s\) missing[\s\S]*guides\/a\.md[\s\S]*guides\/b\.md/);
  });

  it('checks an entry kept from an earlier build (the charter may have changed since)', async () => {
    const text = page({ doc_status: 'active' });
    const kept: Entry = {
      id: 'guides/approved',
      data: build.parse(matter(text).data) as Record<string, unknown>,
      digest: digestOf(text),
      filePath: 'docs/guides/approved.md',
    };
    await expect(load({ '_meta/charter.yaml': RULE, 'guides/approved.md': text }, [kept])).rejects.toThrow(
      'docs/guides/approved.md',
    );
  });

  it('without the rule, the same page loads unchanged', async () => {
    const entries = await load({ 'guides/approved.md': page({ doc_status: 'active' }) });
    expect([...entries.keys()]).toEqual(['guides/approved']);
  });
});
