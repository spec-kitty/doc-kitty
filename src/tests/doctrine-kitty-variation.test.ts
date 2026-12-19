/**
 * The Kitty Variation doctrine (#467, #503): `doctrine/kitty-variation/` holds the
 * files spec-kitty-open-packs copies into its `writing` pack, generated from
 * `src/lib/doctrine/kitty-variation.mjs` and the vocabulary the validator enforces
 * (`vocabulary-core.mjs`). Each file is classified by the vendored packs contract
 * as its kind, and this fails when the files drift from their source, from the
 * vocabulary or from `docs/context/convention.md`. Validity against the charter's
 * contract is the charter's to judge (ADR-0079 D3; doctrine/README.md).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { loadContract } from '../lib/packs/contract.mjs';
import { classify } from '../lib/packs/classify.mjs';
import { DOCTRINE_ARTIFACTS, PACK_DIR, PRINCIPLE_DESCRIPTION_MAX, STATUS_MEANINGS } from '../lib/doctrine/kitty-variation.mjs';
import { checkPack } from '../scripts/generate-doctrine-pack.mjs';
import { CANONICAL_REQUIRED, DEFAULT_INDEX_BASENAME, DOC_TYPES, KINDS, SECTION_TYPE, STATUSES, SUB_PATH_TYPES } from '../lib/vocabulary-core.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PACK = path.join(ROOT, PACK_DIR);
const SCRIPT = fileURLToPath(new URL('../scripts/generate-doctrine-pack.mjs', import.meta.url));
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const temps: string[] = [];
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('the Kitty Variation doctrine', () => {
  it('matches its source (run `pnpm generate:doctrine` when this fails)', () => {
    expect(checkPack(ROOT)).toEqual([]);
  });

  it('holds only files the packs contract classifies, each as its kind (anti-patterns, the lint policy asset)', () => {
    const { fileKinds } = loadContract();
    // The contract classifies a path under the directory that holds the packs, so prefix the pack name.
    const at = (rel: string) => classify(`writing/${rel}`, fileKinds);
    const kindOf: Record<string, string> = { anti_pattern: 'anti-pattern' };
    for (const a of DOCTRINE_ARTIFACTS) {
      expect(at(a.path), a.path).toMatchObject({ expect: 'mapped', kind: kindOf[a.kind] ?? a.kind });
    }
    expect(at('assets/kitty_variation_structural_lint.config.yaml')).toMatchObject({ expect: 'mapped', kind: 'asset-payload' });
    expect(DOCTRINE_ARTIFACTS.filter((a) => a.kind === 'anti_pattern').map((a) => a.id)).toEqual([
      'frontmatter-free-index',
      'two-index-files-in-one-folder',
      'editing-generated-output',
      'status-in-the-wrong-field',
    ]);
  });

  it('gives the structural lint the Kitty Variation policy: its sections, required fields and a frontmatter-free log.md', () => {
    const policy = parseYaml(read(`${PACK_DIR}/assets/kitty_variation_structural_lint.config.yaml`)).structural_lint_config;
    expect(policy.sanctioned_content_sections).toEqual(['index', ...Object.keys(SECTION_TYPE)]);
    expect(policy.sanctioned_content_sections).toContain('presentations');
    expect(policy.frontmatter_required_fields).toEqual([...CANONICAL_REQUIRED]);
    expect(policy.frontmatter_in_scope_exclusions).toContain('**/log.md');
    expect(policy.shadow_tree_nav_exemptions).toEqual([`${DEFAULT_INDEX_BASENAME}.md`, 'log.md']);
    const asset = parseYaml(read(`${PACK_DIR}/assets/kitty_variation_structural_lint.config.yaml.asset.yaml`));
    expect(asset.path).toBe('kitty_variation_structural_lint.config.yaml');
  });

  it('states every value of the vocabulary the validator enforces', () => {
    const guide = parseYaml(read(`${PACK_DIR}/styleguides/kitty-variation.styleguide.yaml`));
    const text = JSON.stringify(guide);
    for (const value of [...STATUSES, ...KINDS, ...DOC_TYPES, ...CANONICAL_REQUIRED, ...Object.keys(SECTION_TYPE)]) {
      expect(text, value).toContain(`\`${value}`);
    }
    for (const r of SUB_PATH_TYPES) {
      const sub = r.file ? r.file.replace(/\.md$/, '') : `${r.dir}/*`;
      expect(text, `${r.section}/${sub}`).toContain(`\`${r.section}/${sub}\` → \`${r.type}\``);
    }
    expect(Object.keys(STATUS_MEANINGS)).toEqual([...STATUSES]);
    expect(text).toContain(`\`${DEFAULT_INDEX_BASENAME}.md\``);
    for (const p of guide.principles) expect(p.description.length, p.name).toBeLessThanOrEqual(PRINCIPLE_DESCRIPTION_MAX);
    const glossary = parseYaml(read(`${PACK_DIR}/glossaries/kitty-variation.glossary.yaml`));
    expect(glossary.terms.map((t: { id: string }) => t.id)).toEqual(
      expect.arrayContaining(['readme-as-index', 'kind', 'doc-status', 'hub']),
    );
  });
});

describe('docs/context/convention.md states the same convention as the doctrine', () => {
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

  it('regenerates a drifted copy back to its source, removing a stray file', () => {
    const root = copy();
    writeFileSync(path.join(root, PACK_DIR, 'notes.md'), 'stray\n');
    writeFileSync(path.join(root, PACK_DIR, 'styleguides/kitty-variation.styleguide.yaml'), 'edited\n');
    expect(spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' }).status).toBe(0);
    expect(checkPack(root)).toEqual([]);
  });
});
