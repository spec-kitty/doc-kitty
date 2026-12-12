/**
 * The staged Kitty Variation doctrine pack (#467): `doctrine/kitty-variation/`
 * is generated from `src/lib/doctrine/kitty-variation.mjs` and the vocabulary the
 * validator enforces (`vocabulary-core.mjs`), reads cleanly with the toolkit's own
 * pack reader, and fails here when it drifts from its source, from the vocabulary,
 * from `docs/context/convention.md`, or from its pinned version.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { readPack } from '../lib/packs/index.mjs';
import {
  BASE_PACK,
  PACK_CONTENT_DIGEST,
  PACK_DIR,
  PACK_ID,
  PACK_VERSION,
  PRINCIPLE_DESCRIPTION_MAX,
  packContentDigest,
  renderPackFiles,
} from '../lib/doctrine/kitty-variation.mjs';
import { checkPack } from '../scripts/generate-doctrine-pack.mjs';
import { CANONICAL_REQUIRED, DEFAULT_INDEX_BASENAME, DOC_TYPES, KINDS, SECTION_TYPE, STATUSES } from '../lib/vocabulary-core.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PACK = path.join(ROOT, PACK_DIR);
const SCRIPT = fileURLToPath(new URL('../scripts/generate-doctrine-pack.mjs', import.meta.url));
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const temps: string[] = [];
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('the staged Kitty Variation pack', () => {
  it('matches its source (run `pnpm generate:doctrine` when this fails)', () => {
    expect(checkPack(ROOT)).toEqual([]);
  });

  it('reads with dockitty-read-pack: no warnings, a verified manifest, the expected inventory', () => {
    const model = readPack(PACK, { repoRoot: ROOT });
    expect(model.problems).toEqual([]);
    expect(model.manifest?.verified).toBe(true);
    expect(model.identity).toMatchObject({
      packId: PACK_ID,
      name: 'kitty-variation',
      version: PACK_VERSION,
      level: 'org',
      dependsOn: [{ packId: BASE_PACK.packId, range: BASE_PACK.range }],
    });
    expect(model.inventory).toEqual({
      source: 'manifest',
      kinds: [
        { kind: 'glossary', ids: ['kitty-variation'] },
        {
          kind: 'procedure',
          ids: ['kitty-variation-convert', 'kitty-variation-find', 'kitty-variation-scaffold', 'kitty-variation-write'],
        },
        { kind: 'styleguide', ids: ['kitty-variation'] },
      ],
    });
    expect(model.document?.title).toBe('Kitty Variation');
  });

  it('cannot change content under an unchanged version (bump PACK_VERSION and re-pin PACK_CONTENT_DIGEST)', () => {
    expect(packContentDigest(renderPackFiles())).toBe(PACK_CONTENT_DIGEST);
  });

  it('states every value of the vocabulary the validator enforces', () => {
    const guide = parseYaml(read(`${PACK_DIR}/styleguides/kitty-variation.styleguide.yaml`));
    const text = JSON.stringify(guide);
    for (const value of [...STATUSES, ...KINDS, ...DOC_TYPES, ...CANONICAL_REQUIRED, ...Object.keys(SECTION_TYPE)]) {
      expect(text, value).toContain(`\`${value}`);
    }
    expect(text).toContain(`\`${DEFAULT_INDEX_BASENAME}.md\``);
    for (const p of guide.principles) expect(p.description.length, p.name).toBeLessThanOrEqual(PRINCIPLE_DESCRIPTION_MAX);
    const glossary = parseYaml(read(`${PACK_DIR}/glossaries/kitty-variation.glossary.yaml`));
    expect(glossary.terms.map((t: { id: string }) => t.id)).toEqual(
      expect.arrayContaining(['readme-as-index', 'kind', 'doc-status', 'hub']),
    );
  });
});

describe('docs/context/convention.md states the same convention as the pack', () => {
  const doc = read('docs/context/convention.md');
  const section = (heading: string) => {
    const start = doc.indexOf(heading);
    expect(start, heading).toBeGreaterThan(-1);
    const next = doc.indexOf('\n### ', start + heading.length);
    return doc.slice(start, next === -1 ? undefined : next);
  };

  it('lists the doc_status values and the required fields', () => {
    const block = /### Required\s+```yaml\n---\n([\s\S]*?)---\n```/.exec(doc)?.[1] ?? '';
    const fields = block.split('\n').filter(Boolean).map((l) => l.split(':')[0]);
    expect(new Set(fields)).toEqual(new Set([...CANONICAL_REQUIRED, 'type']));
    const statuses = /doc_status: (.+)/.exec(block)?.[1].split('|').map((s) => s.trim());
    expect(statuses).toEqual([...STATUSES]);
  });

  it('lists the canonical type values', () => {
    const table = section('### `type` values');
    const types = [...table.matchAll(/^\| `[^|]+\| `([A-Za-z]+)`/gm)].map((m) => m[1]);
    expect(new Set([...types, 'Specification'])).toEqual(new Set(DOC_TYPES));
    expect(table).toContain('`Specification`');
  });

  it('lists the canonical kind values', () => {
    const kinds = section('### `kind` values');
    for (const kind of KINDS) expect(kinds, kind).toContain(`\`${kind}\``);
  });
});

describe('generate-doctrine-pack --check', () => {
  const copy = () => {
    const root = mkdtempSync(path.join(tmpdir(), 'dk-doctrine-'));
    temps.push(root);
    cpSync(PACK, path.join(root, PACK_DIR), { recursive: true });
    return root;
  };

  it('reports a hand edit, a missing file and a stray file, and exits 1', () => {
    const root = copy();
    const dir = path.join(root, PACK_DIR);
    writeFileSync(path.join(dir, 'procedures/kitty-variation-find.procedure.yaml'), 'id: edited\n');
    unlinkSync(path.join(dir, 'glossaries/kitty-variation.glossary.yaml'));
    writeFileSync(path.join(dir, 'notes.md'), 'stray\n');
    expect(checkPack(root)).toEqual([
      { file: 'glossaries/kitty-variation.glossary.yaml', verdict: 'missing' },
      { file: 'notes.md', verdict: 'orphan' },
      { file: 'procedures/kitty-variation-find.procedure.yaml', verdict: 'stale' },
    ]);
    const res = spawnSync(process.execPath, [SCRIPT, '--check', '--root', root], { encoding: 'utf8' });
    expect(res.status).toBe(1);
    expect(res.stdout).toContain(`stale ${PACK_DIR}/procedures/kitty-variation-find.procedure.yaml`);
  });

  it('regenerates a drifted copy back to a clean, readable pack', () => {
    const root = copy();
    writeFileSync(path.join(root, PACK_DIR, 'README.md'), 'edited\n');
    expect(spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' }).status).toBe(0);
    expect(checkPack(root)).toEqual([]);
    expect(readPack(path.join(root, PACK_DIR), { repoRoot: root }).problems).toEqual([]);
  });
});

describe('the hand-off is documented', () => {
  it('AGENTS.md and agents/README.md point to the staged pack', () => {
    expect(read('AGENTS.md')).toContain(PACK_DIR);
    expect(read('agents/README.md')).toContain(PACK_DIR);
  });
});
