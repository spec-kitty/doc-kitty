/**
 * The toolkit's own docs are published with drafts off (ADR-0092, FR-005), and
 * the build fails when a published page's `related` names a draft. `pnpm
 * validate:docs` catches that first: it runs check-links over docs/ in strict
 * mode with DK_PUBLISH_DRAFTS=off (`validate:docs-published`).
 *
 * The production path is the check-links CLI, run here on a small docs tree,
 * once with the related page a draft (fails) and once with it published (the
 * same tree passes).
 */
import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CHECK_LINKS = path.join(REPO_ROOT, 'src/scripts/check-links.mjs');

const page = (title: string, status: string, related?: string): string =>
  [
    '---',
    `title: ${title}`,
    `description: ${title} page of the fixture tree for the published-docs check.`,
    `doc_status: ${status}`,
    ...(related ? ['related:', `  - ${related}`] : []),
    '---',
    '',
    `# ${title}`,
    '',
  ].join('\n');

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

/** A docs tree whose `guides/a` relates to `plans/b`, with `plans/b` in the given status. */
function tree(relatedStatus: string): string {
  dir = mkdtempSync(path.join(tmpdir(), 'published-docs-'));
  const docs = path.join(dir, 'docs');
  mkdirSync(path.join(docs, 'guides'), { recursive: true });
  mkdirSync(path.join(docs, 'plans'), { recursive: true });
  writeFileSync(path.join(docs, 'README.md'), page('Home', 'active'));
  writeFileSync(path.join(docs, 'guides/README.md'), page('Guides', 'active'));
  writeFileSync(path.join(docs, 'guides/a.md'), page('A', 'active', 'plans/b'));
  writeFileSync(path.join(docs, 'plans/README.md'), page('Plans', 'active'));
  writeFileSync(path.join(docs, 'plans/b.md'), page('B', relatedStatus));
  return dir;
}

function checkPublished(cwd: string, drafts: 'on' | 'off') {
  return spawnSync(process.execPath, [CHECK_LINKS, 'docs', '--strict', '--index-basename', 'README'], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, DK_PUBLISH_DRAFTS: drafts },
  });
}

describe('published docs: a related ref to a draft (FR-005)', () => {
  it('fails with drafts off when a published page relates to a draft', () => {
    const run = checkPublished(tree('draft'), 'off');
    expect(run.status).toBe(1);
    expect(run.stdout + run.stderr).toContain('related ref points at a draft page');
    expect(run.stdout + run.stderr).toContain('plans/b');
  });

  it('passes on the same tree once the related page is published (positive control)', () => {
    const run = checkPublished(tree('active'), 'off');
    expect(run.stdout + run.stderr).not.toContain('draft page');
    expect(run.status).toBe(0);
  });

  it('is part of pnpm validate:docs, with drafts off, over docs/', () => {
    const scripts = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')).scripts as Record<string, string>;
    expect(scripts['validate:docs']).toContain('pnpm validate:docs-published');
    const published = scripts['validate:docs-published'];
    expect(published).toMatch(/^DK_PUBLISH_DRAFTS=off node src\/scripts\/check-links\.mjs docs --strict/);
    expect(published).toContain('--astro-config site/astro.config.mjs');
  });
});
