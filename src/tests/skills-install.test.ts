/**
 * `dockitty-skills` (#504, IC-05): the opt-in command that places the shipped
 * skills in a harness skill root and keeps them there.
 *
 * Every case runs the real bin script (the production path) against a
 * temporary project directory, with that directory as the working directory.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../', import.meta.url));
const SCRIPT = path.join(SRC, 'scripts/skills-install.mjs');
const SKILLS_SRC = path.join(SRC, 'skills');
const PKG = JSON.parse(readFileSync(path.join(SRC, 'package.json'), 'utf8')) as {
  name: string;
  version: string;
  bin: Record<string, string>;
  files: string[];
  scripts?: Record<string, string>;
};
const SKILLS = ['doc-kitty-find', 'doc-kitty-scaffold', 'doc-kitty-write'];
const MARKER = '.dockitty-skill.json';

const temps: string[] = [];
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A fresh project directory. */
function project(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'dk-skills-'));
  temps.push(dir);
  return dir;
}

const run = (cwd: string, ...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });

/** Every file under `dir`, as relative path → sha256 of its bytes. */
function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!existsSync(dir)) return out;
  const walk = (d: string) => {
    for (const e of readdirSync(d).sort()) {
      const p = path.join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else out[path.relative(dir, p)] = createHash('sha256').update(readFileSync(p)).digest('hex');
    }
  };
  walk(dir);
  return out;
}

describe('dockitty-skills: package wiring', () => {
  it('is a bin of the package and the skills are in `files`', () => {
    expect(PKG.bin['dockitty-skills']).toBe('./scripts/skills-install.mjs');
    expect(PKG.files).toContain('skills');
  });

  it('adds no install-time hook (P-1: opt-in only)', () => {
    const ROOT_PKG = JSON.parse(readFileSync(path.join(SRC, '..', 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
    for (const scripts of [PKG.scripts ?? {}, ROOT_PKG.scripts ?? {}]) {
      for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) expect(scripts).not.toHaveProperty(hook);
    }
  });

  it('control: the package ships the three skills', () => {
    for (const s of SKILLS) expect(existsSync(path.join(SKILLS_SRC, s, 'SKILL.md')), s).toBe(true);
  });
});

describe('dockitty-skills install / check', () => {
  it('installs every skill into --target with a provenance marker, and prints each file', () => {
    const cwd = project();
    const res = run(cwd, 'install', '--target', 'skills-root');
    expect(res.status, res.stderr).toBe(0);
    for (const s of SKILLS) {
      const dest = path.join(cwd, 'skills-root', s);
      expect(readFileSync(path.join(dest, 'SKILL.md'))).toEqual(readFileSync(path.join(SKILLS_SRC, s, 'SKILL.md')));
      const marker = JSON.parse(readFileSync(path.join(dest, MARKER), 'utf8'));
      expect(marker).toMatchObject({ package: PKG.name, version: PKG.version, skill: s });
      expect(marker.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(res.stdout).toContain(path.join('skills-root', s, 'SKILL.md'));
      expect(res.stdout).toContain(path.join('skills-root', s, MARKER));
    }
  });

  it('resolves --harness against the working directory', () => {
    const cwd = project();
    expect(run(cwd, 'install', '--harness', 'claude').status).toBe(0);
    expect(run(cwd, 'install', '--harness', 'agents').status).toBe(0);
    for (const s of SKILLS) {
      expect(existsSync(path.join(cwd, '.claude/skills', s, 'SKILL.md'))).toBe(true);
      expect(existsSync(path.join(cwd, '.agents/skills', s, 'SKILL.md'))).toBe(true);
    }
  });

  it('check reports current after an install (exit 0), and missing before one (exit 1)', () => {
    const cwd = project();
    const before = run(cwd, 'check', '--target', 'r');
    expect(before.status).toBe(1);
    expect(before.stdout).toMatch(/doc-kitty-find\s+missing/);

    expect(run(cwd, 'install', '--target', 'r').status).toBe(0);
    const res = run(cwd, 'check', '--target', 'r');
    expect(res.status, res.stdout + res.stderr).toBe(0);
    for (const s of SKILLS) expect(res.stdout).toMatch(new RegExp(`${s}\\s+current`));
  });

  it('a local edit is drifted: check exits 1, install refuses and keeps it; --force-owned replaces it', () => {
    const cwd = project();
    expect(run(cwd, 'install', '--target', 'r').status).toBe(0);
    const edited = path.join(cwd, 'r/doc-kitty-write/SKILL.md');
    writeFileSync(edited, 'my local notes\n');

    const check = run(cwd, 'check', '--target', 'r');
    expect(check.status).toBe(1);
    expect(check.stdout).toMatch(/doc-kitty-write\s+drifted/);
    expect(check.stdout).toMatch(/doc-kitty-find\s+current/);

    const before = snapshot(path.join(cwd, 'r'));
    const refused = run(cwd, 'install', '--target', 'r');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('--force-owned');
    expect(snapshot(path.join(cwd, 'r'))).toEqual(before);

    const forced = run(cwd, 'install', '--target', 'r', '--force-owned');
    expect(forced.status, forced.stderr).toBe(0);
    expect(readFileSync(edited)).toEqual(readFileSync(path.join(SKILLS_SRC, 'doc-kitty-write/SKILL.md')));
    expect(run(cwd, 'check', '--target', 'r').status).toBe(0);
  });

  it('a copy from an older package is stale, and install updates it without --force-owned', () => {
    const cwd = project();
    expect(run(cwd, 'install', '--target', 'r').status).toBe(0);
    // Simulate an untouched copy written by an older release: older content, consistent marker.
    const dir = path.join(cwd, 'r/doc-kitty-find');
    const old = 'older skill text\n';
    writeFileSync(path.join(dir, 'SKILL.md'), old);
    const sha = createHash('sha256').update('SKILL.md\0').update(old).update('\0').digest('hex');
    writeFileSync(path.join(dir, MARKER), JSON.stringify({ package: PKG.name, version: '0.0.1', skill: 'doc-kitty-find', sha256: sha }));

    const check = run(cwd, 'check', '--target', 'r');
    expect(check.status).toBe(1);
    expect(check.stdout).toMatch(/doc-kitty-find\s+stale/);

    const update = run(cwd, 'install', '--target', 'r');
    expect(update.status, update.stderr).toBe(0);
    expect(run(cwd, 'check', '--target', 'r').status).toBe(0);
  });

  it('refuses a pre-existing unmarked skill directory and leaves the root byte-identical; installs once it is gone', () => {
    const cwd = project();
    const foreign = path.join(cwd, '.claude/skills/doc-kitty-find');
    mkdirSync(foreign, { recursive: true });
    writeFileSync(path.join(foreign, 'SKILL.md'), '---\nname: doc-kitty-find\ndescription: mine\n---\n');
    writeFileSync(path.join(foreign, 'notes.txt'), 'keep me\n');
    const before = snapshot(path.join(cwd, '.claude'));

    const refused = run(cwd, 'install', '--harness', 'claude');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toMatch(/doc-kitty-find.*not installed by @open-kitty\/doc-toolkit/);
    // Nothing written: not the foreign directory, not the other skills.
    expect(snapshot(path.join(cwd, '.claude'))).toEqual(before);

    // Positive control on the same fixture: the foreign directory was the only obstacle.
    rmSync(foreign, { recursive: true });
    const ok = run(cwd, 'install', '--harness', 'claude');
    expect(ok.status, ok.stderr).toBe(0);
    for (const s of SKILLS) expect(existsSync(path.join(cwd, '.claude/skills', s, MARKER))).toBe(true);
  });

  it('refuses a skill path that is a symlink, so nothing is written outside the root', () => {
    const cwd = project();
    const elsewhere = path.join(cwd, 'elsewhere');
    mkdirSync(elsewhere);
    mkdirSync(path.join(cwd, 'r'));
    symlinkSync(elsewhere, path.join(cwd, 'r/doc-kitty-find'));
    const res = run(cwd, 'install', '--target', 'r');
    expect(res.status).toBe(1);
    expect(readdirSync(elsewhere)).toEqual([]);
  });

  it('--dry-run writes nothing and says what it would write', () => {
    const cwd = project();
    const res = run(cwd, 'install', '--target', 'r', '--dry-run');
    expect(res.status, res.stderr).toBe(0);
    expect(res.stdout).toContain(path.join('r', 'doc-kitty-find', 'SKILL.md'));
    expect(res.stdout).toMatch(/would write/);
    expect(readdirSync(cwd)).toEqual([]);
  });
});

describe('dockitty-skills remove', () => {
  it('deletes only marked directories', () => {
    const cwd = project();
    expect(run(cwd, 'install', '--target', 'r').status).toBe(0);
    // An unmarked copy of one skill and an unrelated skill: neither is ours.
    rmSync(path.join(cwd, 'r/doc-kitty-write', MARKER));
    mkdirSync(path.join(cwd, 'r/other-skill'));
    writeFileSync(path.join(cwd, 'r/other-skill/SKILL.md'), 'other\n');
    const keep = { ...snapshot(path.join(cwd, 'r/doc-kitty-write')), ...snapshot(path.join(cwd, 'r/other-skill')) };

    const res = run(cwd, 'remove', '--target', 'r');
    expect(res.status, res.stderr).toBe(0);
    expect(existsSync(path.join(cwd, 'r/doc-kitty-find'))).toBe(false);
    expect(existsSync(path.join(cwd, 'r/doc-kitty-scaffold'))).toBe(false);
    expect(res.stdout).toContain(path.join('r', 'doc-kitty-find', 'SKILL.md'));
    expect({ ...snapshot(path.join(cwd, 'r/doc-kitty-write')), ...snapshot(path.join(cwd, 'r/other-skill')) }).toEqual(keep);
  });

  it('keeps a drifted copy unless --force-owned', () => {
    const cwd = project();
    expect(run(cwd, 'install', '--target', 'r').status).toBe(0);
    writeFileSync(path.join(cwd, 'r/doc-kitty-find/SKILL.md'), 'edited\n');
    const refused = run(cwd, 'remove', '--target', 'r');
    expect(refused.status).toBe(1);
    expect(existsSync(path.join(cwd, 'r/doc-kitty-find/SKILL.md'))).toBe(true);
    expect(run(cwd, 'remove', '--target', 'r', '--force-owned').status).toBe(0);
    expect(existsSync(path.join(cwd, 'r/doc-kitty-find'))).toBe(false);
  });
});

describe('dockitty-skills list and usage', () => {
  it('list prints the shipped skills', () => {
    const res = run(project(), 'list');
    expect(res.status).toBe(0);
    for (const s of SKILLS) expect(res.stdout).toContain(s);
  });

  it.each([
    [[]],
    [['frobnicate']],
    [['install']],
    [['install', '--harness', 'claude', '--target', 'r']],
    [['install', '--harness', 'vim']],
    [['install', '--target']],
    [['check', '--target', 'r', '--bogus']],
  ])('exits 2 on bad usage: %j', (args) => {
    const cwd = project();
    const res = run(cwd, ...args);
    expect(res.status).toBe(2);
    expect(readdirSync(cwd)).toEqual([]);
  });
});
