#!/usr/bin/env node
/**
 * assert-consumer-skills.mjs — the DocKitty agent skills, proven from the PACKED
 * tarball installed in the consumer fixture (#504, SC-001, IC-01).
 *
 * Usage:
 *   node assert-consumer-skills.mjs [<dist-dir>]   (the dist arg is ignored)
 *   node assert-consumer-skills.mjs --self-test    (positive control only)
 *
 * Auto-discovered and run by `run-consumption-test.mjs` (step 6, glob
 * `assert-consumer-*.mjs`) after the fixture is installed from `toolkit.tgz`.
 * Presence in node_modules is not the claim (S-7): a harness has to be able to
 * discover each skill, and everything a skill names has to resolve from a
 * consumer project.
 *
 *   T018 TARBALL CONTENTS. `node_modules/@open-kitty/doc-toolkit/skills/` holds
 *        exactly doc-kitty-find, doc-kitty-write and doc-kitty-scaffold, and
 *        doc-kitty-convert is absent from that same listing.
 *   T019 DISCOVERY PATH. In a throwaway consumer project (a temp directory
 *        whose node_modules links to the fixture's installed tree), run the
 *        installed bin through the package manager, `pnpm exec dockitty-skills
 *        install --harness claude`, then `--harness agents`, and assert each
 *        `<root>/skills/<skill>/SKILL.md` exists with `name: <skill>` in its
 *        frontmatter: the path a harness reads. The committed fixture is never
 *        written to; the temp project is removed afterwards.
 *   T020 EVERYTHING RESOLVES, for every installed SKILL.md:
 *        - every `pnpm exec dockitty-*` names a bin in node_modules/.bin;
 *        - every relative link resolves inside the skill directory (none is
 *          expected in the shipped skills);
 *        - every repository link has one of the forms the drift gate accepts,
 *          `https://github.com/open-kitty/doc-kitty/(blob|tree)/v<version>/<path>`
 *          or `https://raw.githubusercontent.com/open-kitty/doc-kitty/v<version>/<path>`,
 *          with `<version>` (full semver, prerelease included) equal to the
 *          installed package version and `<path>` present in this repository's
 *          WORKING TREE: a directory for `tree`, a file otherwise. These URLs
 *          are checked OFFLINE against the working tree and never fetched, so
 *          the suite stays hermetic in CI;
 *        - the forbidden source-tree patterns (`node src/`, `../../`,
 *          `pnpm generate:`) appear nowhere, code blocks included.
 *        Positive control: the same checker runs first over an inline seed with
 *        one contradiction per check (a missing repo path, a version mismatch,
 *        a link that isn't a blob/tree/raw URL, a `tree` link to a file, a raw
 *        link to a missing path, a relative link leaving the skill directory,
 *        a missing file inside it, a `node src/` command, an unknown bin) and
 *        must report each, while the seed's valid blob/tree/raw links are not
 *        reported, or this script fails (a checker that cannot fail proves
 *        nothing).
 *
 * Note: the temp project's `node_modules/.bin/dockitty-skills` is a symlink
 * straight to the installed package's declared `bin` target
 * (`scripts/skills-install.mjs` inside the fixture's store), not to pnpm's
 * generated launcher. Why: pnpm's launcher is a shell script that finds its
 * target relative to its own directory (`$basedir/../@open-kitty/doc-toolkit/…`)
 * and exports the fixture store's NODE_PATH, so a copy of it in the temp
 * project points at nothing, and generating a proper one would mean running a
 * pnpm install in the temp project. What this skips is only pnpm's launcher:
 * `pnpm exec` still finds the command through the project's `node_modules/.bin`,
 * and the file it runs, by its shebang, is the one unpacked from the installed
 * tarball, so the code under test is still the packed package's.
 *
 * Exit 0 when every check passes; 1 with one `✖ [<check>] <skill>: …` line per
 * failure otherwise. Node's stdlib only.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..', '..');
const FIXTURE_DIR = path.resolve(SCRIPT_DIR, '..', 'consumer-fixture');
const FIXTURE_MODULES = path.join(FIXTURE_DIR, 'node_modules');
const TOOLKIT_MODULE = path.join(FIXTURE_MODULES, '@open-kitty', 'doc-toolkit');

const EXPECTED_SKILLS = ['doc-kitty-find', 'doc-kitty-scaffold', 'doc-kitty-write'];
const ABSENT_SKILLS = ['doc-kitty-convert'];
const HARNESS_ROOTS = { claude: '.claude/skills', agents: '.agents/skills' };
const FORBIDDEN = ['node src/', '../../', 'pnpm generate:'];
const REPO_URL = 'https://github.com/open-kitty/doc-kitty';
const RAW_URL = 'https://raw.githubusercontent.com/open-kitty/doc-kitty';
/** Full semver, prerelease included: `v0.9.0-rc.1` is not `v0.9.0`. */
const SEMVER = String.raw`\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?`;
const REPO_LINK = new RegExp(String.raw`^https:\/\/github\.com\/open-kitty\/doc-kitty\/(blob|tree)\/v(${SEMVER})\/(.+)$`);
const RAW_LINK = new RegExp(String.raw`^https:\/\/raw\.githubusercontent\.com\/open-kitty\/doc-kitty\/v(${SEMVER})\/(.+)$`);
const FORMS = `${REPO_URL}/(blob|tree)/v<version>/<path> or ${RAW_URL}/v<version>/<path>`;

const failures = [];
const fail = (check, skill, message) => failures.push(`[${check}] ${skill}: ${message}`);

// ── T020 checker: pure over a SKILL.md text, shared by the seed and the real run ──

/**
 * Every problem in one SKILL.md text.
 * @param {string} text
 * @param {{ skillDir: string, bins: Set<string>, version: string, repoRoot: string }} ctx
 * @returns {{ check: string, message: string }[]}
 */
export function checkSkillText(text, ctx) {
  const problems = [];
  const add = (check, message) => problems.push({ check, message });

  for (const m of text.matchAll(/pnpm exec (dockitty-[a-z0-9-]+)/g)) {
    if (!ctx.bins.has(m[1])) add('bin', `\`pnpm exec ${m[1]}\` names no bin in node_modules/.bin`);
  }

  const targets = [
    ...[...text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((m) => m[1]),
    ...[...text.matchAll(/^\s*\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+.*)?$/gm)].map((m) => m[1]),
  ];
  const skillReal = path.resolve(ctx.skillDir);
  for (const t of targets) {
    if (/^(https?:|mailto:)/i.test(t) || t.startsWith('#')) continue;
    const rel = t.split('#')[0].split('?')[0];
    const resolved = path.resolve(skillReal, rel);
    const inside = resolved === skillReal || resolved.startsWith(skillReal + path.sep);
    if (!inside) add('relative-link', `\`${t}\` leaves the skill directory`);
    else if (!existsSync(resolved)) add('relative-link', `\`${t}\` does not resolve inside the skill directory`);
  }

  for (const m of text.matchAll(/https?:\/\/(?:github\.com|raw\.githubusercontent\.com)\/open-kitty\/doc-kitty[^\s)>`"'\]]*/g)) {
    const url = m[0].replace(/[.,;:]+$/, '');
    const repo = url.match(REPO_LINK);
    const raw = repo ? undefined : url.match(RAW_LINK);
    if (!repo && !raw) {
      add('repo-link', `\`${url}\` is not of the form ${FORMS}`);
      continue;
    }
    const [kind, version, rawPath] = repo ? [repo[1], repo[2], repo[3]] : ['raw', raw[1], raw[2]];
    if (version !== ctx.version) add('repo-link', `\`${url}\` pins v${version}, the installed package is v${ctx.version}`);
    const rel = decodeURIComponent(rawPath.split('#')[0].split('?')[0]).replace(/\/+$/, '');
    const resolved = path.resolve(ctx.repoRoot, rel);
    const stat = resolved.startsWith(ctx.repoRoot + path.sep) && existsSync(resolved) ? statSync(resolved) : undefined;
    if (!stat) add('repo-link', `\`${url}\`: ${rel} does not exist in the repository working tree`);
    else if (kind === 'tree' && !stat.isDirectory()) add('repo-link', `\`${url}\`: a tree link, but ${rel} is not a directory in the working tree`);
    else if (kind !== 'tree' && !stat.isFile()) add('repo-link', `\`${url}\`: a ${kind} link, but ${rel} is not a file in the working tree`);
  }

  for (const pattern of FORBIDDEN) {
    if (text.includes(pattern)) add('forbidden', `contains \`${pattern}\``);
  }
  return problems;
}

/** Positive control: the checker must catch one contradiction per check, and pass the valid links. */
function selfTest() {
  const version = '0.0.0-seed.1';
  const skillDir = mkdtempSync(path.join(tmpdir(), 'dk-skill-seed-'));
  try {
    // A real file inside the seed skill, so the missing one is missing for its own reason.
    mkdirSync(path.join(skillDir, 'references'));
    writeFileSync(path.join(skillDir, 'references', 'present.md'), '# present\n');
    const seed = [
      '---',
      'name: seed',
      'description: A seed that must fail.',
      '---',
      '',
      `See [the convention](${REPO_URL}/blob/v${version}/docs/no-such-file.md)`,
      'and [a sibling](../other-skill/SKILL.md).',
      `An old pin: [convention](${REPO_URL}/blob/v0.0.1/docs/context/convention.md).`,
      `A prerelease read short: [convention](${REPO_URL}/blob/v0.0.0/docs/context/agent-first.md).`,
      `Not a file link: [issue](${REPO_URL}/issues/504).`,
      `A tree link to a file: [tree](${REPO_URL}/tree/v${version}/docs/context/README.md).`,
      `A raw link to nothing: ${RAW_URL}/v${version}/docs/no-such-raw.md.`,
      'A [missing reference](references/missing.md) and a [present one](references/present.md).',
      // The valid forms, which must NOT be reported.
      `Valid: [blob](${REPO_URL}/blob/v${version}/docs/context/convention.md),`,
      `[tree](${REPO_URL}/tree/v${version}/docs/context/) and`,
      `${RAW_URL}/v${version}/docs/context/convention.md as text.`,
      '',
      '```sh',
      'node src/scripts/scaffold.mjs',
      'pnpm exec dockitty-no-such-bin',
      '```',
    ].join('\n');
    const found = checkSkillText(seed, { skillDir, bins: new Set(['dockitty-scaffold']), version, repoRoot: REPO_ROOT });
    const has = (check, needle) => found.some((p) => p.check === check && p.message.includes(needle));
    const expected = [
      ['repo-link', 'docs/no-such-file.md does not exist'],
      ['repo-link', 'pins v0.0.1, the installed package'],
      ['repo-link', 'pins v0.0.0, the installed package'],
      ['repo-link', '/issues/504` is not of the form'],
      ['repo-link', 'docs/context/README.md is not a directory'],
      ['repo-link', 'docs/no-such-raw.md does not exist'],
      ['relative-link', '`../other-skill/SKILL.md` leaves the skill directory'],
      ['relative-link', '`references/missing.md` does not resolve inside the skill directory'],
      ['forbidden', 'node src/'],
      ['bin', 'dockitty-no-such-bin'],
    ];
    const missed = expected.filter(([c, n]) => !has(c, n));
    for (const [c, n] of missed) fail('self-test', 'seed', `the checker did not report ${c} for \`${n}\``);
    // Negative control on the same seed: the valid blob, tree and raw links and the
    // present reference pass, so the checker discriminates rather than flagging every link.
    const unexpected = found.filter((p) => !expected.some(([c, n]) => p.check === c && p.message.includes(n)));
    for (const p of unexpected) fail('self-test', 'seed', `the checker reported a valid line: [${p.check}] ${p.message}`);
    const ok = missed.length === 0 && unexpected.length === 0;
    if (ok) {
      console.log(`✓ self-test: the seed's ${expected.length} contradictions are reported and its valid blob/tree/raw links are not:`);
      for (const [c, n] of expected) console.log(`    ${c}: ${n}`);
    }
    return ok;
  } finally {
    rmSync(skillDir, { recursive: true, force: true });
  }
}

// ── T018: tarball contents ───────────────────────────────────────────────────

function tarballContents() {
  const skillsDir = path.join(TOOLKIT_MODULE, 'skills');
  if (!existsSync(skillsDir)) {
    fail('T018 tarball', 'skills/', `no skills/ directory in the installed package (${path.relative(REPO_ROOT, skillsDir)}); is "skills" in src/package.json files?`);
    return false;
  }
  const listing = readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const missing = EXPECTED_SKILLS.filter((s) => !listing.includes(s));
  const extra = listing.filter((s) => !EXPECTED_SKILLS.includes(s));
  for (const s of missing) fail('T018 tarball', s, 'missing from the installed package skills/');
  for (const s of extra) fail('T018 tarball', s, 'unexpected in the installed package skills/');
  // Absence is only meaningful next to the presence of the others in the same
  // listing, so a missing skills/ directory or listing fails above, never passes here.
  for (const s of ABSENT_SKILLS) {
    if (listing.includes(s)) fail('T018 tarball', s, 'must not ship in the package');
  }
  if (missing.length || extra.length || ABSENT_SKILLS.some((s) => listing.includes(s))) return false;
  console.log(`✓ T018: installed skills/ = {${listing.join(', ')}}; ${ABSENT_SKILLS.join(', ')} absent`);
  return true;
}

// ── T019 + T020: discovery through the bin, then resolution of each copy ─────

function frontmatterName(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return undefined;
  const line = m[1].split(/\r?\n/).find((l) => /^name:\s*/.test(l));
  return line?.replace(/^name:\s*/, '').trim().replace(/^["']|["']$/g, '');
}

function discoveryAndResolution() {
  const toolkitReal = realpathSync(TOOLKIT_MODULE);
  const pkg = JSON.parse(readFileSync(path.join(toolkitReal, 'package.json'), 'utf8'));
  const bins = new Set(readdirSync(path.join(FIXTURE_MODULES, '.bin')));
  const binEntry = pkg.bin?.['dockitty-skills'];
  if (!binEntry || !bins.has('dockitty-skills')) {
    fail('T019 discovery', 'dockitty-skills', 'the installed package declares no dockitty-skills bin, or node_modules/.bin has no shim for it');
    return;
  }
  const project = mkdtempSync(path.join(tmpdir(), 'dk-skills-consumer-'));
  try {
    // Pin the fixture's package manager so `pnpm exec` runs the same pnpm the
    // fixture was installed with (corepack would otherwise pick another major).
    const { packageManager } = JSON.parse(readFileSync(path.join(FIXTURE_DIR, 'package.json'), 'utf8'));
    writeFileSync(
      path.join(project, 'package.json'),
      `${JSON.stringify({ name: 'dk-skills-consumer', version: '0.0.0', private: true, packageManager }, null, 2)}\n`,
    );
    // The project's own node_modules/.bin holds one link: the installed
    // package's declared dockitty-skills bin, by its real path in the fixture's
    // store. node_modules is a REAL directory, never a link to the fixture's
    // tree: `pnpm exec` may verify or prune the project's dependencies, and that
    // must never reach the fixture's install.
    mkdirSync(path.join(project, 'node_modules', '.bin'), { recursive: true });
    symlinkSync(path.join(toolkitReal, binEntry), path.join(project, 'node_modules', '.bin', 'dockitty-skills'));

    for (const harness of Object.keys(HARNESS_ROOTS)) {
      const r = spawnSync('pnpm', ['exec', 'dockitty-skills', 'install', '--harness', harness], {
        cwd: project,
        encoding: 'utf8',
      });
      const out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`;
      if (r.status !== 0) {
        fail('T019 discovery', harness, `\`pnpm exec dockitty-skills install --harness ${harness}\` exited ${r.status}\n${out}`);
        continue;
      }
      const root = path.join(project, HARNESS_ROOTS[harness]);
      for (const skill of EXPECTED_SKILLS) {
        const skillDir = path.join(root, skill);
        const file = path.join(skillDir, 'SKILL.md');
        const shown = `${HARNESS_ROOTS[harness]}/${skill}/SKILL.md`;
        if (!existsSync(file)) {
          fail('T019 discovery', skill, `${shown} not installed`);
          continue;
        }
        const text = readFileSync(file, 'utf8');
        const name = frontmatterName(text);
        if (name !== skill) {
          fail('T019 discovery', skill, `${shown} frontmatter name is ${JSON.stringify(name)}, want "${skill}"`);
        }
        for (const p of checkSkillText(text, { skillDir, bins, version: pkg.version, repoRoot: REPO_ROOT })) {
          fail(`T020 ${p.check}`, skill, `${shown}: ${p.message}`);
        }
      }
      console.log(`✓ T019: pnpm exec dockitty-skills install --harness ${harness} → ${HARNESS_ROOTS[harness]}/{${EXPECTED_SKILLS.join(', ')}}`);
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const selfOk = selfTest();
  if (process.argv.includes('--self-test')) {
    report('the positive control holds: the seed fails the checker');
    return;
  }
  if (!selfOk) {
    report();
    return;
  }
  if (!existsSync(TOOLKIT_MODULE)) {
    fail('T018 tarball', '@open-kitty/doc-toolkit', `not installed at ${TOOLKIT_MODULE}; run run-consumption-test.mjs`);
    report();
    return;
  }
  if (tarballContents()) discoveryAndResolution();
  report();
}

function report(okMessage = 'skills ship, install through the bin, and everything they name resolves') {
  if (failures.length) {
    for (const f of failures) console.error(`✖ ${f}`);
    console.error(`✖ assert-consumer-skills: ${failures.length} failure(s)`);
    process.exit(1);
  }
  console.log(`✓ assert-consumer-skills: ${okMessage}`);
}

main();
