/**
 * No tracked file links an old example URL (ADR-0093, FR-003).
 *
 * The example moved from https://open-kitty.github.io/doc-kitty/ to
 * …/doc-kitty/example/, and its old URLs are not redirected. The toolkit's own
 * docs site now owns /doc-kitty/. A link to /doc-kitty/<path> is therefore
 * stale when <path> is a page or file of the example and not one of the
 * toolkit docs site: it now 404s or lands on a different page.
 *
 * Historical records are exempt: they quote URLs as they were.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
// Built from parts so this file never matches its own scan.
const ORIGIN = ['https://open-kitty.github.io', 'doc-kitty'].join('/');
const URL_RE = new RegExp(`${ORIGIN.replace(/[.]/g, '\\.')}/([^\\s)"'\`<>\\]]*)`, 'g');

/** Records that quote URLs as they were; never rewritten. */
const HISTORICAL = [
  'kitty-specs/',
  'docs/adr/',
  'docs/changelog/',
  'example/docs/changelog/',
  'mcp/tests/corpus/fixtures/',
  'research/',
  'CHANGELOG.md',
];

const PAGE_FORMS = (p: string): string[] => [
  `${p}.md`,
  `${p}.mdx`,
  `${p}/README.md`,
  `${p}/index.md`,
  `${p}/index.mdx`,
];

/** Whether the site rooted at `docsDir` (with `publicDir`) serves `route`. */
function serves(route: string, docsDir: string, publicDir?: string): boolean {
  const clean = route.replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '');
  if (clean === '') return true;
  if (publicDir && existsSync(path.join(REPO_ROOT, publicDir, clean))) return true;
  return PAGE_FORMS(clean).some((f) => existsSync(path.join(REPO_ROOT, docsDir, f)));
}

/** The old-example URLs in `text`: example routes the toolkit docs site does not serve. */
export function staleExampleLinks(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const route = m[1];
    if (route === 'example' || route.startsWith('example/')) continue;
    if (!serves(route, 'example/docs', 'example/public')) continue;
    if (serves(route, 'docs')) continue;
    found.push(`${ORIGIN}/${route}`);
  }
  return found;
}

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files'], { cwd: REPO_ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !HISTORICAL.some((h) => f === h || f.startsWith(h)))
    .filter((f) => /\.(md|mdx|ts|tsx|mjs|js|json|ya?ml|astro|txt)$/.test(f));
}

describe('old example URLs (ADR-0093)', () => {
  it('finds an old example link when one is present (positive control)', () => {
    // A real example page that the toolkit docs site does not serve.
    expect(serves('guides/scenarios-in-pages', 'example/docs')).toBe(true);
    expect(serves('guides/scenarios-in-pages', 'docs')).toBe(false);
    const planted = `See [it](${ORIGIN}/guides/scenarios-in-pages/).`;
    expect(staleExampleLinks(planted)).toEqual([`${ORIGIN}/guides/scenarios-in-pages/`]);
    // The same page at the example's new address, and a toolkit page, are fine.
    expect(staleExampleLinks(`${ORIGIN}/example/guides/scenarios-in-pages/`)).toEqual([]);
    expect(staleExampleLinks(`${ORIGIN}/guides/consumer-setup/`)).toEqual([]);
  });

  it('no tracked file outside historical records links one', () => {
    const offenders: string[] = [];
    for (const file of trackedFiles()) {
      const abs = path.join(REPO_ROOT, file);
      if (!existsSync(abs)) continue;
      for (const url of staleExampleLinks(readFileSync(abs, 'utf8'))) offenders.push(`${file}: ${url}`);
    }
    expect(offenders).toEqual([]);
  });
});
