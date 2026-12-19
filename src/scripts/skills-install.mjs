#!/usr/bin/env node
/**
 * `dockitty-skills`: place the DocKitty agent skills shipped in this package in
 * a harness skill root, and keep them there (#504, IC-05).
 *
 * Opt-in environment provisioning: it runs only when invoked, never on install.
 * The usage, the ownership rules and the exit codes are in HELP below
 * (`dockitty-skills --help`).
 *
 * Node built-ins only; reads nothing from the environment but the working
 * directory and the arguments.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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
  dockitty-skills list    [--harness … | --target <dir>]
  dockitty-skills --help`;
const HELP = `dockitty-skills: place the skills shipped in ${PKG.name} in a harness skill root.
Opt-in: it runs only when you invoke it, never on package install.

${USAGE}

Root:
  --harness claude   .claude/skills/ under the working directory (the project root)
  --harness agents   .agents/skills/ under the working directory
  --target <dir>     any directory, relative to the working directory
  The root must not be a symlink. A --harness root must also resolve, through
  any symlinked parent, to a path inside the working directory.

Ownership:
  Each installed skill directory carries ${MARKER}
  ({ package, version, skill, sha256 }); sha256 covers every file in the
  directory but the marker. A directory without that marker, or a symlink, is
  not ours: it is never written to or removed. A marked copy whose files no
  longer match the marker, or that contains a symlink or other non-regular
  entry, was edited locally (drifted): install and remove keep it unless
  --force-owned. Every refusal is decided before anything is written.
  --dry-run prints what install or remove would do and changes nothing.
  A marked directory under the root for a skill this package no longer ships
  is orphaned: check and list report it, remove deletes it (refusing a drifted
  one unless --force-owned), install leaves it alone. An unmarked directory or
  a symlink of that name is not ours, and is not reported or touched.

check prints one state per skill:
  current   matches this package
  stale     an untouched copy from another version; install updates it
  drifted   edited locally
  missing   not installed
  foreign   present but not installed by ${PKG.name}
and one line per orphaned copy:
  orphaned  installed by ${PKG.name}, but this package no longer ships the skill

list prints the shipped skills and, given a root, the orphaned copies under it.

Exit codes: 0 done, or every skill current and nothing orphaned; 1 refused,
or any skill not current (stale, drifted, missing or foreign) or any copy
orphaned; 2 usage error.`;

const cwd = process.cwd();
const show = (p) => path.relative(cwd, p) || '.';

function usageError(message) {
  console.error(`✖ ${message}\n${USAGE}`);
  process.exit(2);
}

function refuse(problems) {
  for (const p of problems) console.error(`✖ ${p}`);
  console.error('Nothing was changed.');
  process.exit(1);
}

/** Parse argv strictly: one command, known flags only, exactly one root for root commands. */
function parseArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  const [command, ...rest] = argv;
  if (!COMMANDS.includes(command)) usageError(command ? `unknown command "${command}"` : 'no command given');
  const allowed = {
    install: ['--harness', '--target', '--force-owned', '--dry-run'],
    check: ['--harness', '--target'],
    remove: ['--harness', '--target', '--force-owned', '--dry-run'],
    list: ['--harness', '--target'],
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
  if (opts.harness !== undefined && opts.target !== undefined) usageError('give --harness or --target, not both');
  if (command === 'list' && opts.harness === undefined && opts.target === undefined) return opts;
  if (opts.harness === undefined && opts.target === undefined) usageError('give --harness or --target');
  if (opts.harness !== undefined && !Object.hasOwn(HARNESS_ROOTS, opts.harness)) {
    usageError(`unknown harness "${opts.harness}". Known harnesses: ${Object.keys(HARNESS_ROOTS).join(', ')}`);
  }
  return opts;
}

/** `p` with every existing ancestor's symlinks resolved; the parts that don't exist yet are kept as given. */
function realpathAllowingMissing(p) {
  const tail = [];
  let head = p;
  while (!existsSync(head)) {
    const parent = path.dirname(head);
    if (parent === head) break;
    tail.unshift(path.basename(head));
    head = parent;
  }
  return path.join(realpathSync(head), ...tail);
}

/**
 * The one root check every root command runs (install, check, remove): the root
 * must not be a symlink or a non-directory, and a --harness root must stay
 * inside the working directory after resolving symlinked parents.
 */
function resolveRoot(opts) {
  const root = path.resolve(cwd, opts.harness !== undefined ? HARNESS_ROOTS[opts.harness] : opts.target);
  let stat = null;
  try {
    stat = lstatSync(root);
  } catch {
    // Missing: fine; install creates it, check and remove see every skill missing.
  }
  if (stat?.isSymbolicLink()) refuse([`${show(root)} is a symlink; give the real directory as the root`]);
  if (stat && !stat.isDirectory()) refuse([`${show(root)} exists and is not a directory`]);
  if (opts.harness !== undefined) {
    const real = realpathAllowingMissing(root);
    const base = realpathSync(cwd);
    const rel = path.relative(base, real);
    if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
      refuse([`--harness ${opts.harness}: ${show(root)} resolves to ${real}, outside the working directory`]);
    }
  }
  return root;
}

/**
 * Walk `dir` without following symlinks. `files` are the regular files,
 * `irregular` everything else that isn't a directory (symlinks, sockets, …);
 * both are relative, sorted, with POSIX separators.
 */
function scan(dir, rel = '', out = { files: [], irregular: [] }) {
  for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) scan(dir, r, out);
    else if (entry.isFile()) out.files.push(r);
    else out.irregular.push(r);
  }
  if (!rel) {
    out.files.sort();
    out.irregular.sort();
  }
  return out;
}

/** The content hash of a skill directory (every file but the marker), or null when it holds a non-regular entry. */
function treeHash(dir) {
  const { files, irregular } = scan(dir);
  if (irregular.length) return null;
  const hash = createHash('sha256');
  for (const rel of files) {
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

/** Our marker in `dir`, or null when it is absent, not a regular file, unreadable or another package's. */
function readMarker(dir, name) {
  try {
    const file = path.join(dir, MARKER);
    if (!lstatSync(file).isFile()) return null;
    const m = JSON.parse(readFileSync(file, 'utf8'));
    return m && m.package === PKG.name && m.skill === name && typeof m.sha256 === 'string' ? m : null;
  } catch {
    return null;
  }
}

/** The state of one skill under the root, with the reason when it is foreign or drifted. */
function stateOf(root, skill) {
  const dest = path.join(root, skill.name);
  let stat;
  try {
    stat = lstatSync(dest);
  } catch {
    return { dest, state: 'missing' };
  }
  if (stat.isSymbolicLink()) return { dest, state: 'foreign', why: 'is a symlink' };
  if (!stat.isDirectory()) return { dest, state: 'foreign', why: 'is not a directory' };
  const marker = readMarker(dest, skill.name);
  if (!marker) return { dest, state: 'foreign', why: `exists but was not installed by ${PKG.name}` };
  const hash = treeHash(dest);
  if (hash === null) return { dest, state: 'drifted', why: 'contains a symlink or other non-regular entry' };
  if (hash !== marker.sha256) return { dest, state: 'drifted', why: 'was edited locally' };
  if (marker.sha256 !== skill.sha256 || marker.version !== PKG.version) return { dest, state: 'stale' };
  return { dest, state: 'current' };
}

/**
 * Marked copies under the root of skills this package no longer ships. Only real
 * directories carrying our marker for their own name; a symlink, an unmarked
 * directory or another package's copy is not ours and is left out.
 */
function orphansOf(root) {
  if (!existsSync(root)) return [];
  const shipped = new Set(shippedSkills().map((s) => s.name));
  const out = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !SKILL_NAME.test(entry.name) || shipped.has(entry.name)) continue;
    const dest = path.join(root, entry.name);
    const marker = readMarker(dest, entry.name);
    if (!marker) continue;
    const hash = treeHash(dest);
    const drift = hash === null ? 'contains a symlink or other non-regular entry' : hash !== marker.sha256 ? 'was edited locally' : undefined;
    out.push({ name: entry.name, dest, version: marker.version, drift });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const orphanLine = (o) =>
  `${o.name}  orphaned (installed by ${PKG.name} ${o.version ?? '?'}; this package no longer ships it${o.drift ? `; ${o.drift}` : ''})`;

function install(opts) {
  const root = resolveRoot(opts);
  const plan = shippedSkills().map((skill) => ({ skill, ...stateOf(root, skill) }));
  const problems = [];
  for (const { skill, dest, state, why } of plan) {
    if (state === 'foreign') problems.push(`${show(dest)}: ${skill.name} ${why}; move it away to install`);
    if (state === 'drifted' && !opts.forceOwned) problems.push(`${show(dest)}: ${skill.name} ${why}; rerun with --force-owned to replace it`);
  }
  if (problems.length) refuse(problems);

  const verb = opts.dryRun ? 'would write' : 'write';
  for (const { skill, dest, state } of plan) {
    if (state === 'current') {
      console.log(`current ${show(dest)}`);
      continue;
    }
    // rmSync removes symlinks inside the copy, never what they point to.
    if (!opts.dryRun && state !== 'missing') rmSync(dest, { recursive: true });
    for (const rel of scan(skill.src).files) {
      const to = path.join(dest, rel);
      if (!opts.dryRun) {
        mkdirSync(path.dirname(to), { recursive: true });
        writeFileSync(to, readFileSync(path.join(skill.src, rel)));
      }
      console.log(`${verb} ${show(to)}`);
    }
    const marker = { package: PKG.name, version: PKG.version, skill: skill.name, sha256: skill.sha256 };
    if (!opts.dryRun) writeFileSync(path.join(dest, MARKER), `${JSON.stringify(marker, null, 2)}\n`);
    console.log(`${verb} ${show(path.join(dest, MARKER))}`);
  }
}

function check(opts) {
  const root = resolveRoot(opts);
  let allCurrent = true;
  for (const skill of shippedSkills()) {
    const { state, why } = stateOf(root, skill);
    if (state !== 'current') allCurrent = false;
    console.log(`${skill.name}  ${state}${why ? ` (${why})` : ''}`);
  }
  const orphans = orphansOf(root);
  for (const o of orphans) console.log(orphanLine(o));
  process.exit(allCurrent && !orphans.length ? 0 : 1);
}

function remove(opts) {
  const root = resolveRoot(opts);
  const plan = [
    ...shippedSkills().map((skill) => ({ skill, ...stateOf(root, skill) })),
    // Orphans under the same rules: marked, real directories; drifted ones need --force-owned.
    ...orphansOf(root).map((o) => ({ skill: o, dest: o.dest, state: o.drift ? 'drifted' : 'orphaned', why: o.drift })),
  ];
  const problems = plan
    .filter(({ state }) => state === 'drifted' && !opts.forceOwned)
    .map(({ skill, dest, why }) => `${show(dest)}: ${skill.name} ${why}; rerun with --force-owned to remove it`);
  if (problems.length) refuse(problems);

  const verb = opts.dryRun ? 'would remove' : 'remove';
  for (const { dest, state, why } of plan) {
    if (state === 'missing') continue;
    if (state === 'foreign') {
      console.log(`skip ${show(dest)} (${why})`);
      continue;
    }
    const { files, irregular } = scan(dest);
    for (const rel of [...files, ...irregular].sort()) console.log(`${verb} ${show(path.join(dest, rel))}`);
    if (!opts.dryRun) rmSync(dest, { recursive: true });
    console.log(`${verb} ${show(dest)}${path.sep}`);
  }
}

function list(opts) {
  console.log(`${PKG.name} ${PKG.version} ships:`);
  for (const skill of shippedSkills()) console.log(`  ${skill.name}`);
  if (opts.harness === undefined && opts.target === undefined) return;
  const root = resolveRoot(opts);
  const orphans = orphansOf(root);
  if (orphans.length) console.log(`orphaned under ${show(root)}:`);
  for (const o of orphans) console.log(`  ${orphanLine(o)}`);
}

const opts = parseArgs(process.argv.slice(2));
({ install, check, remove, list })[opts.command](opts);
