// Table-driven proof of the change-surface classifier: first-match precedence
// (spec.md §"Change-surface map") and the run_* derivations (data-model.md).
// Runnable offline: `node --test .github/scripts/`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPath, deriveChangeGroups, formatOutputs } from './derive-change-groups.mjs';

// ---- Per-file first-match precedence (overlap cases are the point) ----------
const CLASSIFY_CASES = [
  // A workflow file that is ALSO markdown must resolve to workflows, never repo_docs.
  ['.github/workflows/ci.yml', 'workflows'],
  ['.github/workflows/nightly.md', 'workflows'],
  // example build config is code, NOT example_content.
  ['example/astro.config.mjs', 'code'],
  ['example/tsconfig.json', 'code'],
  ['example/src/pages/index.astro', 'code'],
  ['src/scripts/check-links.mjs', 'code'],
  // Gherkin generator code (ADR-0046) is code → runs doc-sanity's validate:features.
  ['src/lib/gherkin/generate.mjs', 'code'],
  ['src/scripts/generate-feature-pages.mjs', 'code'],
  ['package.json', 'code'],
  ['pnpm-lock.yaml', 'code'],
  ['pnpm-workspace.yaml', 'code'],
  ['tsconfig.base.json', 'code'],
  ['vitest.config.ts', 'code'],
  // doc-kitty-mcp-server WP02: the mcp package and the consumption harness
  // classify as code (mirrors .github/filters.yml).
  ['mcp/src/corpus/snapshot.ts', 'code'],
  ['tests/consumption/mcp-package.test.ts', 'code'],
  // #467: the generated doctrine pack, its README included, is code.
  ['doctrine/kitty-variation/pack.yaml', 'code'],
  ['doctrine/README.md', 'code'],
  // deployed example content.
  ['example/docs/adr/0001.md', 'example_content'],
  ['example/public/logo.svg', 'example_content'],
  // Gherkin sources the build generates example/docs/behaviour from (ADR-0046).
  ['example/features/shipping/book-consignment.feature', 'example_content'],
  // `.feature` files the example's pages include with `::gherkin{src}` (ADR-0051).
  ['example/scenarios/init/init.feature', 'example_content'],
  // the glossary source the build generates committed pages from (#398).
  ['example/.contextive/definitions.yaml', 'example_content'],
  // the toolkit docs site's code and config (ADR-0092).
  ['site/astro.config.mjs', 'code'],
  ['site/package.json', 'code'],
  ['site/src/content.config.ts', 'code'],
  ['tests/a11y-site/site-smoke.spec.ts', 'code'],
  ['playwright.site.config.ts', 'code'],
  ['site/public/robots.txt', 'repo_docs'],
  // the deployed toolkit docs site's content (ADR-0092): docs/ and CHANGELOG.md.
  ['docs/architecture/ci-cd-pipeline.md', 'repo_docs'],
  ['CHANGELOG.md', 'repo_docs'],
  // repository Markdown that is not deployed.
  ['README.md', 'repo_meta'],
  ['AGENTS.md', 'repo_meta'],
  ['agents/persona.md', 'repo_meta'],
  // changelog fragments (ADR-0072) are repo docs → doc-sanity runs `validate:changelog`.
  ['docs/changelog/unreleased/250-github-alerts.md', 'repo_docs'],
  // ignored.
  ['research/spike.md', 'ignored'],
  ['notes/diagram.excalidraw', 'ignored'],
  ['sketch.excalidraw', 'ignored'],
  ['whatever/nested/sketch.excalidraw', 'ignored'],
  // CI logic outside workflows/ (ADR-0072): the helpers, the filter file and the
  // composite actions change what CI does, so they run every lane.
  ['.github/scripts/ci-ok-decision.mjs', 'workflows'],
  ['.github/filters.yml', 'workflows'],
  ['.github/actions/build-example/action.yml', 'workflows'],
  // unmatched → null (contributes to no lane; mirrors paths-filter).
  ['LICENSE', null],
];

test('classifyPath resolves each path to its first-match primary group', () => {
  for (const [path, expected] of CLASSIFY_CASES) {
    assert.equal(classifyPath(path), expected, `path ${path}`);
  }
});

// First-match precedence is binding: repo_docs (`docs/**`) is listed ABOVE ignored
// (`**/*.excalidraw`) in the change-surface map, so an excalidraw file that lives
// under docs/ resolves to repo_docs. The ignored `**/*.excalidraw` only catches
// excalidraw files outside the higher-precedence trees (root, research/, etc.).
test('excalidraw under docs/ resolves to repo_docs (docs/** outranks ignored)', () => {
  assert.equal(classifyPath('docs/whiteboard.excalidraw'), 'repo_docs');
});
test('excalidraw outside precedence trees resolves to ignored', () => {
  assert.equal(classifyPath('assets/board.excalidraw'), 'ignored');
});

// ---- run_* derivation from a set of changed paths --------------------------
const DERIVE_CASES = [
  {
    name: 'toolkit docs (repo_docs) → doc-sanity + build-site, no code-quality, no example build (NFR-001)',
    paths: ['docs/architecture/ci-cd-pipeline.md'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: false, run_build_site: true, primary: 'repo_docs' },
    groups: { workflows: false, code: false, example_content: false, repo_docs: true, repo_meta: false, ignored: false },
  },
  {
    name: 'repository Markdown (repo_meta) → doc-sanity only',
    paths: ['README.md', 'agents/persona.md'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: false, run_build_site: false, primary: 'repo_meta' },
    groups: { workflows: false, code: false, example_content: false, repo_docs: false, repo_meta: true, ignored: false },
  },
  {
    name: 'CHANGELOG.md (rendered on the toolkit site) → build-site',
    paths: ['CHANGELOG.md'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: false, run_build_site: true, primary: 'repo_docs' },
    groups: { workflows: false, code: false, example_content: false, repo_docs: true, repo_meta: false, ignored: false },
  },
  {
    name: 'site/ config (code) → code-quality + both builds',
    paths: ['site/astro.config.mjs'],
    expect: { run_code_quality: true, run_doc_sanity: true, run_build_example: true, run_build_site: true, primary: 'code' },
    groups: { workflows: false, code: true, example_content: false, repo_docs: false, repo_meta: false, ignored: false },
  },
  {
    name: 'code-only → code-quality + doc-sanity + build-example',
    paths: ['src/scripts/check-links.mjs'],
    expect: { run_code_quality: true, run_doc_sanity: true, run_build_example: true, primary: 'code' },
    groups: { workflows: false, code: true, example_content: false, repo_docs: false, ignored: false },
  },
  {
    name: 'example_content → doc-sanity + build-example (no code-quality, no build-site)',
    paths: ['example/docs/adr/0001.md'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: true, run_build_site: false, primary: 'example_content' },
    groups: { workflows: false, code: false, example_content: true, repo_docs: false, ignored: false },
  },
  {
    name: 'feature-only (example/features) → doc-sanity + build-example (ADR-0046)',
    paths: ['example/features/shipping/book-consignment.feature'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: true, primary: 'example_content' },
    groups: { workflows: false, code: false, example_content: true, repo_docs: false, ignored: false },
  },
  {
    name: 'workflows → everything',
    paths: ['.github/workflows/ci.yml'],
    expect: { run_code_quality: true, run_doc_sanity: true, run_build_example: true, run_build_site: true, primary: 'workflows' },
    groups: { workflows: true, code: false, example_content: false, repo_docs: false, ignored: false },
  },
  {
    name: 'ignored-only → no lanes (detect+ci-ok still run live)',
    paths: ['research/spike.md', 'notes/board.excalidraw'],
    expect: { run_code_quality: false, run_doc_sanity: false, run_build_example: false, run_build_site: false, primary: 'ignored' },
    groups: { workflows: false, code: false, example_content: false, repo_docs: false, ignored: true },
  },
  {
    name: 'unmatched-only → no lanes, no primary',
    paths: ['LICENSE'],
    expect: { run_code_quality: false, run_doc_sanity: false, run_build_example: false, primary: null },
    groups: { workflows: false, code: false, example_content: false, repo_docs: false, ignored: false },
  },
  {
    name: 'multi-group union (code + repo_docs) — both booleans true, unions hold',
    paths: ['src/x.ts', 'docs/y.md'],
    expect: { run_code_quality: true, run_doc_sanity: true, run_build_example: true, primary: 'code' },
    groups: { workflows: false, code: true, example_content: false, repo_docs: true, ignored: false },
  },
  {
    name: 'multi-group union (example_content + repo_docs)',
    paths: ['example/docs/a.md', 'docs/b.md'],
    expect: { run_code_quality: false, run_doc_sanity: true, run_build_example: true, primary: 'example_content' },
    groups: { workflows: false, code: false, example_content: true, repo_docs: true, ignored: false },
  },
  {
    name: 'real change alongside ignored still triggers lanes',
    paths: ['research/spike.md', 'src/x.ts'],
    expect: { run_code_quality: true, run_doc_sanity: true, run_build_example: true, primary: 'code' },
    groups: { workflows: false, code: true, example_content: false, repo_docs: false, ignored: true },
  },
];

test('deriveChangeGroups (path mode) derives run_* and group booleans', () => {
  for (const c of DERIVE_CASES) {
    const r = deriveChangeGroups(c.paths);
    for (const [k, v] of Object.entries(c.expect)) {
      assert.equal(r[k], v, `${c.name} :: ${k}`);
    }
    for (const [k, v] of Object.entries(c.groups)) {
      assert.equal(r[k], v, `${c.name} :: group ${k}`);
    }
  }
});

// ---- Boolean-input mode (what the live job feeds from paths-filter) ---------
test('deriveChangeGroups (boolean mode) matches path mode', () => {
  for (const c of DERIVE_CASES) {
    const r = deriveChangeGroups(c.groups);
    for (const [k, v] of Object.entries(c.expect)) {
      assert.equal(r[k], v, `${c.name} (bool) :: ${k}`);
    }
  }
});

test('boolean mode accepts string "true"/"false" (Actions output shape)', () => {
  const r = deriveChangeGroups({
    workflows: 'false',
    code: 'true',
    example_content: 'false',
    repo_docs: 'false',
    ignored: 'false',
  });
  assert.equal(r.run_code_quality, true);
  assert.equal(r.run_build_example, true);
  assert.equal(r.run_doc_sanity, true);
  assert.equal(r.primary, 'code');
});

test('workflows overlap: a .md workflow file forces all lanes, not doc-sanity-only', () => {
  const r = deriveChangeGroups(['.github/workflows/deploy.md']);
  assert.equal(r.workflows, true);
  assert.equal(r.repo_docs, false);
  assert.equal(r.run_code_quality, true);
  assert.equal(r.run_build_example, true);
});

// ---- pr:pause-ci (ADR-0072) -------------------------------------------------
test('paused: every run_* is false and paused=true, whatever changed', () => {
  const r = deriveChangeGroups(['src/scripts/check-links.mjs', '.github/workflows/ci.yml'], { paused: true });
  assert.equal(r.paused, true);
  assert.equal(r.run_code_quality, false);
  assert.equal(r.run_doc_sanity, false);
  assert.equal(r.run_build_example, false);
});

test('not paused: paused=false and the lanes run as usual', () => {
  const r = deriveChangeGroups(['src/scripts/check-links.mjs']);
  assert.equal(r.paused, false);
  assert.equal(r.run_code_quality, true);
});

test('paused: run_build_site is false too', () => {
  assert.equal(deriveChangeGroups(['docs/a.md'], { paused: true }).run_build_site, false);
});

test('formatOutputs carries repo_meta and run_build_site', () => {
  const out = formatOutputs(deriveChangeGroups(['docs/a.md', 'README.md']));
  assert.match(out, /^repo_meta=true$/m);
  assert.match(out, /^run_build_site=true$/m);
});

test('formatOutputs carries paused', () => {
  assert.match(formatOutputs(deriveChangeGroups(['README.md'], { paused: true })), /^paused=true$/m);
});

