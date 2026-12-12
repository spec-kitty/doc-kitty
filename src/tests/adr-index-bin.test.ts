/**
 * `dockitty-adr-index` (#464): the ADR index generator published as a bin.
 *
 * Every case runs the manifest's bin target the way a package manager's shim
 * does: the file itself, executed through its shebang, not `node <script>`.
 * The installed-package run (through `node_modules/.bin`) is in the
 * consumption test (`tests/consumption/scripts/run-consumption-test.mjs`).
 */
import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(path.join(SRC, 'package.json'), 'utf8')) as { bin: Record<string, string> };
const BIN = 'dockitty-adr-index';

const adr = (title: string, updated = '2026-11-01') =>
  `---\ntitle: "${title}"\ndescription: A fixture ADR.\ndoc_status: active\nupdated: ${updated}\nkind: ADR\n---\n\n# ${title}\n\n## Status\n\nAccepted\n`;

const README = '# ADRs\n\nThe decisions.\n\n| ID | Title | Status | Date |\n|----|----|----|----|\n\nTrailing prose.\n';

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

/** A throwaway `docs/adr` tree; returns the ADR folder. */
function adrTree(files: Record<string, string>, readme = README) {
  const root = mkdtempSync(path.join(tmpdir(), 'adr-bin-'));
  dirs.push(root);
  const dir = path.join(root, 'docs', 'adr');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'README.md'), readme);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

/** Run the bin target directly (shebang + executable bit), as a `.bin` shim would. */
function bin(args: string[], cwd?: string) {
  const target = path.join(SRC, manifest.bin[BIN]);
  const r = spawnSync(target, args, { encoding: 'utf8', cwd });
  if (r.error) throw r.error;
  return { code: r.status, stdout: r.stdout, stderr: r.stderr, out: `${r.stdout}${r.stderr}` };
}

describe(`${BIN} is published`, () => {
  it('is a bin of the package, pointing at the generator the script path names', () => {
    expect(manifest.bin[BIN]).toBe('./scripts/generate-adr-index.mjs');
  });

  it('--help prints the usage on stdout and exits 0', () => {
    const r = bin(['--help']);
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/^usage: dockitty-adr-index /);
  });
});

describe(`${BIN} (default mode) and --check`, () => {
  it('--check exits 1 on a stale index and names the command that fixes it', () => {
    const dir = adrTree({ '0001-a.md': adr('A'), '0002-b.md': adr('B') });
    const r = bin(['--check', '--dir', dir]);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/out of sync/);
    // Run from a checkout, not an installed package, the bin name is not on
    // PATH, so the fix names the script by path. The installed-package run
    // (consumption test) checks that it names `dockitty-adr-index` there.
    expect(r.stderr).toMatch(/Run `node \S*scripts\/generate-adr-index\.mjs --dir /);
    expect(r.stderr).toContain(`--dir ${dir}\``);
  });

  it('an ADR with broken frontmatter is not a usage error: it exits 1 naming the cause', () => {
    const dir = adrTree({ '0001-a.md': '---\ntitle: [unclosed\n---\n\n# A\n' });
    const r = bin(['--check', '--dir', dir]);
    expect(r.code).toBe(1);
    expect(r.stderr).not.toMatch(/usage: dockitty-adr-index/);
  });

  it('rewrites the index, after which --check exits 0', () => {
    const dir = adrTree({ '0001-a.md': adr('A'), '0002-b.md': adr('B', '2026-11-02') });
    const gen = bin(['--dir', dir]);
    expect(gen.code).toBe(0);
    expect(gen.stdout).toMatch(/regenerated the ADR index/);
    const text = readFileSync(path.join(dir, 'README.md'), 'utf8');
    expect(text).toContain('| [0001](./0001-a.md) | A | Accepted | 2026-11-01 |');
    expect(text).toContain('| [0002](./0002-b.md) | B | Accepted | 2026-11-02 |');
    expect(text).toMatch(/The decisions\.[\s\S]*Trailing prose\./);

    const chk = bin(['--check', '--dir', dir]);
    expect(chk.code).toBe(0);
    expect(chk.stdout).toMatch(/regeneration-clean/);
  });

  it('defaults to docs/adr under the working directory', () => {
    const dir = adrTree({ '0001-a.md': adr('A') });
    const cwd = path.dirname(path.dirname(dir));
    expect(bin(['--check'], cwd).code).toBe(1);
    expect(bin([], cwd).code).toBe(0);
    expect(bin(['--check'], cwd).code).toBe(0);
  });

  it('honours --readme', () => {
    const dir = adrTree({ '0001-a.md': adr('A') });
    const readme = path.join(path.dirname(dir), 'adr-index.md');
    writeFileSync(readme, README);
    expect(bin(['--dir', dir, '--readme', readme]).code).toBe(0);
    expect(readFileSync(readme, 'utf8')).toContain('[0001](./0001-a.md)');
    expect(bin(['--check', '--dir', dir, '--readme', readme]).code).toBe(0);
  });
});

describe(`${BIN} --check-ids`, () => {
  it('exits 1 when two ADRs share an id, naming both paths', () => {
    const dir = adrTree({ '0001-a.md': adr('A'), 'era/0001-b.md': adr('B'), '0002-c.md': adr('C') });
    const r = bin(['--check-ids', '--dir', dir]);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/0001: 0001-a\.md, era\/0001-b\.md/);
  });

  it('reads date-seq ids from the charter, across era folders (#356)', () => {
    const dir = adrTree({
      'era-1/2026-10-31-1-docsite.md': adr('Docsite'),
      'era-2/2026-10-31-1-budget.md': adr('Budget'),
      'era-2/2026-10-31-2-other.md': adr('Other'),
    });
    const docsRoot = path.dirname(dir);
    mkdirSync(path.join(docsRoot, '_meta'), { recursive: true });
    writeFileSync(path.join(docsRoot, '_meta', 'charter.yaml'), 'version: 1\nadr:\n  id:\n    preset: date-seq\n');
    const r = bin(['--check-ids', '--dir', dir]);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/2026-10-31-1: era-1\/2026-10-31-1-docsite\.md, era-2\/2026-10-31-1-budget\.md/);
    expect(r.stderr).not.toMatch(/2026-10-31-2:/);
  });

  it('exits 0 when every id is unique, even with a stale table and no README', () => {
    const dir = adrTree({ '0001-a.md': adr('A'), '0002-b.md': adr('B') });
    rmSync(path.join(dir, 'README.md'));
    const r = bin(['--check-ids', '--dir', dir]);
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/2 ADR id\(s\), all unique/);
  });
});

describe(`${BIN} usage errors exit 2`, () => {
  it.each([
    [['--bogus'], /unknown option --bogus/],
    [['extra'], /unexpected argument extra/],
    [['--dir'], /--dir needs a value/],
    [['--readme', '--check'], /--readme needs a value/],
    [['--check', '--check-ids'], /separate modes/],
  ])('%j', (args, message) => {
    const r = bin(args as string[]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(message);
    expect(r.stderr).toMatch(/usage: dockitty-adr-index/);
  });

  it('an ADR folder that does not exist', () => {
    const r = bin(['--check', '--dir', path.join(tmpdir(), 'no-such-adr-folder-464')]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/does not exist/);
  });

  it('a README that does not exist', () => {
    const dir = adrTree({ '0001-a.md': adr('A') });
    const r = bin(['--check', '--dir', dir, '--readme', path.join(dir, 'missing.md')]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/missing\.md does not exist/);
  });

  it('a README with no table', () => {
    const dir = adrTree({ '0001-a.md': adr('A') }, '# ADRs\n\nNo table here.\n');
    const r = bin(['--check', '--dir', dir]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/no `\|`-prefixed table region/);
  });

  it('a malformed adr.id axis in the charter', () => {
    const dir = adrTree({ '0001-a.md': adr('A') });
    const docsRoot = path.dirname(dir);
    mkdirSync(path.join(docsRoot, '_meta'), { recursive: true });
    writeFileSync(path.join(docsRoot, '_meta', 'charter.yaml'), 'version: 1\nadr:\n  id:\n    preset: not-a-preset\n');
    const r = bin(['--check-ids', '--dir', dir]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/charter/);
  });
});
