#!/usr/bin/env node
/**
 * Generate the Kitty Variation doctrine (#467, #503) in `doctrine/kitty-variation/`
 * from `src/lib/doctrine/kitty-variation.mjs` and `src/lib/vocabulary-core.mjs`:
 * the files spec-kitty-open-packs copies into its `writing` pack.
 *
 *   node src/scripts/generate-doctrine-pack.mjs [--check] [--root <dir>]
 *
 * The generator owns the whole directory: a file it does not produce is removed
 * on write and reported as `orphan` by `--check`.
 *
 * `--check` writes nothing and prints one line per file that differs, with a
 * verdict (`missing`, `stale` or `orphan`, after ADR-0087 D3). Exit 0 when the
 * staged files match, 1 when it drifts, 2 on a usage error.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { PACK_DIR, renderDoctrineFiles } from '../lib/doctrine/kitty-variation.mjs';
import { compareCodeUnit } from '../lib/vocabulary-core.mjs';

const USAGE = 'usage: generate-doctrine-pack [--check] [--root <dir>]';
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Every generated file: path relative to the doctrine directory → content.
 *
 * @returns {Map<string, string>}
 */
export function expectedFiles() {
  return renderDoctrineFiles();
}

/** @param {string} dir @returns {string[]} pack-relative POSIX paths */
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .sort(compareCodeUnit);
}

/**
 * Compare the staged pack under `root` with the generated one.
 *
 * @param {string} root the repository root
 * @returns {{ file: string, verdict: 'missing' | 'stale' | 'orphan' }[]}
 */
export function checkPack(root) {
  const dir = path.join(root, PACK_DIR);
  const expected = expectedFiles();
  /** @type {{ file: string, verdict: 'missing' | 'stale' | 'orphan' }[]} */
  const drift = [];
  for (const [rel, content] of expected) {
    const abs = path.join(dir, rel);
    if (!existsSync(abs)) drift.push({ file: rel, verdict: 'missing' });
    else if (readFileSync(abs, 'utf8') !== content) drift.push({ file: rel, verdict: 'stale' });
  }
  for (const rel of listFiles(dir)) if (!expected.has(rel)) drift.push({ file: rel, verdict: 'orphan' });
  return drift.sort((a, b) => compareCodeUnit(a.file, b.file));
}

/**
 * Write the staged pack under `root`, removing any file the generator does not produce.
 *
 * @param {string} root the repository root
 * @returns {string[]} the files written
 */
export function writePack(root) {
  const dir = path.join(root, PACK_DIR);
  const expected = expectedFiles();
  for (const rel of listFiles(dir)) if (!expected.has(rel)) rmSync(path.join(dir, rel));
  for (const [rel, content] of expected) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), content);
  }
  return [...expected.keys()];
}

/**
 * @param {string[]} argv
 * @returns {number} the exit code
 */
export function main(argv) {
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: { check: { type: 'boolean', default: false }, root: { type: 'string' } } }));
  } catch (error) {
    process.stderr.write(`${/** @type {Error} */ (error).message}\n${USAGE}\n`);
    return 2;
  }
  const root = path.resolve(values.root ?? REPO_ROOT);
  if (values.check) {
    const drift = checkPack(root);
    for (const d of drift) process.stdout.write(`${d.verdict} ${PACK_DIR}/${d.file}\n`);
    if (drift.length > 0) {
      process.stdout.write(`${drift.length} file(s) drift from the source; run \`pnpm generate:doctrine\` and commit.\n`);
      return 1;
    }
    process.stdout.write(`${PACK_DIR} matches its source.\n`);
    return 0;
  }
  const written = writePack(root);
  process.stdout.write(`wrote ${written.length} file(s) to ${PACK_DIR}\n`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2));
