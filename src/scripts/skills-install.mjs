#!/usr/bin/env node
/**
 * `dockitty-skills`: place the DocKitty agent skills shipped in this package in
 * a harness skill root, and keep them there (#504, IC-05).
 *
 * Opt-in environment provisioning: it runs only when invoked, never on install.
 *
 * Usage:
 *   dockitty-skills install (--harness claude|agents | --target <dir>) [--force-owned] [--dry-run]
 *   dockitty-skills check   (--harness claude|agents | --target <dir>)
 *   dockitty-skills remove  (--harness claude|agents | --target <dir>) [--force-owned] [--dry-run]
 *   dockitty-skills list
 *
 * `--harness` names a root relative to the working directory (the project root):
 * `claude` → `.claude/skills/`, `agents` → `.agents/skills/`. `--target` is any
 * directory, relative to the working directory.
 *
 * Ownership: each installed skill directory carries `.dockitty-skill.json`
 * ({ package, version, skill, sha256 }). The hash covers every file in the
 * directory except the marker. A directory without our marker is not ours and
 * is never written to or removed; a marked copy whose hash no longer matches its
 * marker was edited locally (drifted) and is kept unless `--force-owned`.
 * Every refusal is decided before anything is written.
 *
 * `check` prints one state per skill: current, stale (the package is newer),
 * drifted (edited), missing or foreign (not ours).
 *
 * Exit codes: 0 done / all current; 1 refused / not all current; 2 usage.
 * Node built-ins only; reads nothing from the environment but the working
 * directory and the arguments.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG_DIR = fileURLToPath(new URL('../', import.meta.url));
const SKILLS_DIR = path.join(PKG_DIR, 'skills');
const PKG = JSON.parse(readFileSync(path.join(PKG_DIR, 'package.json'), 'utf8'));
const MARKER = '.dockitty-skill.json';
const HARNESS_ROOTS = { claude: '.claude/skills', agents: '.agents/skills' };
const SKILL_NAME = /^[a-z0-9][a-z0-9-]*$/;
const COMMANDS = ['install', 'check', 'remove', 'list'];
const USAGE = `usage:
  dockitty-skills install (--harness ${Object.keys(HARNESS_ROOTS).join('|')} | --target <dir>) [--force-owned] [--dry-run]
  dockitty-skills check   (--harness … | --target <dir>)
  dockitty-skills remove  (--harness … | --target <dir>) [--force-owned] [--dry-run]
  dockitty-skills list`;

const cwd = process.cwd();
const show = (p) => path.relative(cwd, p) || '.';

function usageError(message) {
  console.error(`✖ ${message}\n${USAGE}`);
  process.exit(2);
}

/** Parse argv strictly: one command, known flags only, exactly one root for root commands. */
function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!COMMANDS.includes(command)) usageError(command ? `unknown command "${command}"` : 'no command given');
  const allowed = {
    install: ['--harness', '--target', '--force-owned', '--dry-run'],
    check: ['--harness', '--target'],
    remove: ['--harness', '--target', '--force-owned', '--dry-run'],
    list: [],
  }[command];
  const opts = { command, forceOwned: false, dryRun: false, harness: undefined, target: undefined };
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!allowed.includes(arg)) usageError(`unknown argument "${arg}" for ${command}`);
    if (arg === '--harness' || arg === '--target') {
      const value = rest[++i];
      if (value === undefined || value.startsWith('--')) usageError(`${arg} needs a value`);
      opts[arg.slice(2)] = value;
    } else if (arg === '--force-owned') opts.forceOwned = true;
    else if (arg === '--dry-run') opts.dryRun = true;
  }
  if (command === 'list') return opts;
  if (opts.harness !== undefined && opts.target !== undefined) usageError('give --harness or --target, not both');
  if (opts.harness === undefined && opts.target === undefined) usageError('give --harness or --target');
  if (opts.harness !== undefined && !Object.hasOwn(HARNESS_ROOTS, opts.harness)) {
    usageError(`unknown harness "${opts.harness}". Known harnesses: ${Object.keys(HARNESS_ROOTS).join(', ')}`);
  }
  opts.root = path.resolve(cwd, opts.harness !== undefined ? HARNESS_ROOTS[opts.harness] : opts.target);
  return opts;
}

/** Relative paths of the regular files under `dir`, sorted, POSIX separators. */
function filesUnder(dir, rel = '') {
  const out = [];
  for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...filesUnder(dir, r));
    else out.push(r);
  }
  return out.sort();
}

/** The content hash of a skill directory: every file but the marker, by path and bytes. */
function treeHash(dir) {
  const hash = createHash('sha256');
  for (const rel of filesUnder(dir)) {
    if (rel === MARKER) continue;
    hash.update(`${rel}\0`).update(readFileSync(path.join(dir, rel))).update('\0');
  }
  return hash.digest('hex');
}

/** The skills this package ships: each `skills/<name>/` with a SKILL.md. */
function shippedSkills() {
  return readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && SKILL_NAME.test(e.name) && existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
    .map((e) => ({ name: e.name, src: path.join(SKILLS_DIR, e.name), sha256: treeHash(path.join(SKILLS_DIR, e.name)) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Our marker in `dir`, or null when it is absent, unreadable or another package's. */
function readMarker(dir, name) {
  try {
    const m = JSON.parse(readFileSync(path.join(dir, MARKER), 'utf8'));
    return m && m.package === PKG.name && m.skill === name && typeof m.sha256 === 'string' ? m : null;
  } catch {
    return null;
  }
}

/** The state of one skill under the root. */
function stateOf(root, skill) {
  const dest = path.join(root, skill.name);
  let stat;
  try {
    stat = lstatSync(dest);
  } catch {
    return { dest, state: 'missing' };
  }
  if (!stat.isDirectory()) return { dest, state: 'foreign' }; // a file or a symlink: never ours
  const marker = readMarker(dest, skill.name);
  if (!marker) return { dest, state: 'foreign' };
  if (treeHash(dest) !== marker.sha256) return { dest, state: 'drifted' };
  if (marker.sha256 !== skill.sha256 || marker.version !== PKG.version) return { dest, state: 'stale' };
  return { dest, state: 'current' };
}

/** Refuse when the root path itself is not a directory we can write skills into. */
function assertRootUsable(root) {
  if (existsSync(root) && !lstatSync(root).isDirectory()) {
    console.error(`✖ ${show(root)} exists and is not a directory`);
    process.exit(1);
  }
}

function refuse(problems) {
  for (const p of problems) console.error(`✖ ${p}`);
  console.error('Nothing was changed.');
  process.exit(1);
}

function install({ root, forceOwned, dryRun }) {
  assertRootUsable(root);
  const skills = shippedSkills();
  const plan = skills.map((skill) => ({ skill, ...stateOf(root, skill) }));
  const problems = [];
  for (const { skill, dest, state } of plan) {
    if (state === 'foreign') problems.push(`${show(dest)}: ${skill.name} exists but was not installed by ${PKG.name}; move it away to install`);
    if (state === 'drifted' && !forceOwned) problems.push(`${show(dest)}: ${skill.name} was edited locally; rerun with --force-owned to replace it`);
  }
  if (problems.length) refuse(problems);

  const verb = dryRun ? 'would write' : 'write';
  for (const { skill, dest, state } of plan) {
    if (state === 'current') {
      console.log(`current ${show(dest)}`);
      continue;
    }
    if (!dryRun && state !== 'missing') rmSync(dest, { recursive: true });
    for (const rel of filesUnder(skill.src)) {
      const to = path.join(dest, rel);
      if (!dryRun) {
        mkdirSync(path.dirname(to), { recursive: true });
        writeFileSync(to, readFileSync(path.join(skill.src, rel)));
      }
      console.log(`${verb} ${show(to)}`);
    }
    const marker = { package: PKG.name, version: PKG.version, skill: skill.name, sha256: skill.sha256 };
    if (!dryRun) writeFileSync(path.join(dest, MARKER), `${JSON.stringify(marker, null, 2)}\n`);
    console.log(`${verb} ${show(path.join(dest, MARKER))}`);
  }
}

function check({ root }) {
  let allCurrent = true;
  for (const skill of shippedSkills()) {
    const { state } = stateOf(root, skill);
    if (state !== 'current') allCurrent = false;
    console.log(`${skill.name}  ${state}`);
  }
  process.exit(allCurrent ? 0 : 1);
}

function remove({ root, forceOwned, dryRun }) {
  const plan = shippedSkills().map((skill) => ({ skill, ...stateOf(root, skill) }));
  const problems = plan
    .filter(({ state }) => state === 'drifted' && !forceOwned)
    .map(({ skill, dest }) => `${show(dest)}: ${skill.name} was edited locally; rerun with --force-owned to remove it`);
  if (problems.length) refuse(problems);

  const verb = dryRun ? 'would remove' : 'remove';
  for (const { dest, state } of plan) {
    if (state === 'missing') continue;
    if (state === 'foreign') {
      console.log(`skip ${show(dest)} (not installed by ${PKG.name})`);
      continue;
    }
    for (const rel of filesUnder(dest)) console.log(`${verb} ${show(path.join(dest, rel))}`);
    if (!dryRun) rmSync(dest, { recursive: true });
    console.log(`${verb} ${show(dest)}${path.sep}`);
  }
}

function list() {
  console.log(`${PKG.name} ${PKG.version} ships:`);
  for (const skill of shippedSkills()) console.log(`  ${skill.name}`);
}

const opts = parseArgs(process.argv.slice(2));
({ install, check, remove, list })[opts.command](opts);
