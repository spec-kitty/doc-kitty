/**
 * `print: true` on its own turns the print layer on in a real build, and a build without
 * it carries none of the layer (ADR-0081 as amended, review of #462 LOW-4). The unit
 * tests cover the option and the manifest separately; this pins the wiring between them
 * on the chrome fixture.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { buildChromeFixture, NON_HUB_PAGE } from './fixtures/chrome/harness.mjs';

const BUILD_TIMEOUT = 240_000;
/**
 * Markers of the layer: a rule of `print.css`, and the print client's own click selector
 * (`beforeprint` alone would not do: the disclosure control has a print fallback too).
 */
const PRINT_RULE = /@page\s*\{\s*size:\s*A4/;
const HOOK = /\[data-dk-print\]/;

/** The page and every emitted CSS and JS file, as one text. */
function builtText(dist: string): string {
  const assets = path.join(dist, '_astro');
  const files = readdirSync(assets).filter((name) => /\.(css|js)$/.test(name));
  return [readFileSync(path.join(dist, NON_HUB_PAGE), 'utf8'), ...files.map((name) => readFileSync(path.join(assets, name), 'utf8'))].join('\n');
}

describe('the print option in a real build', () => {
  it(
    'print: true alone brings the print rules and the force-light hook',
    () => {
      const build = buildChromeFixture({ options: { print: true } });
      expect(build.status, build.output).toBe(0);
      const text = builtText(build.dist);
      expect(text).toMatch(PRINT_RULE);
      expect(text).toMatch(HOOK);
    },
    BUILD_TIMEOUT,
  );

  it(
    'control: without it, the build carries neither',
    () => {
      const build = buildChromeFixture({ options: {} });
      expect(build.status, build.output).toBe(0);
      const text = builtText(build.dist);
      expect(text).not.toMatch(PRINT_RULE);
      expect(text).not.toMatch(HOOK);
    },
    BUILD_TIMEOUT,
  );
});

/** A section purpose longer than Starlight's 180-character `description` cap (#474). */
const LONG_PURPOSE =
  'How an author writes, structures and publishes a page on this site, from the first draft to review, with the ' +
  'conventions for headings, links, diagrams and metadata that keep every page consistent and easy to find later.';

describe('section print documents in a real build (#474)', () => {
  it(
    'a long purpose builds and prints in full; an excluded or empty section gets no print document',
    () => {
      const sections = readFileSync(new URL('./fixtures/chrome/site/docs/_meta/sections.yaml', import.meta.url), 'utf8').replace(
        /(- id: guides\n(?:\s+\w+: .*\n)*?\s+type: Guide\n)/,
        `$1    purpose: ${JSON.stringify(LONG_PURPOSE)}\n`,
      );
      expect(sections).toContain(LONG_PURPOSE);
      // `reference` is excluded from the site (ADR-0070); `plans` is registered with no folder.
      // The glossary has no folder either, but the build generates it, so it still prints.
      const build = buildChromeFixture({
        options: { exclude: ['reference'], pdf: { sections: true } },
        files: { 'docs/_meta/sections.yaml': `${sections.trimEnd()}\n  - id: plans\n    label: Plans\n    order: 60\n` },
      });
      expect(build.status, build.output).toBe(0);
      const guides = readFileSync(path.join(build.dist, 'print', 'guides', 'index.html'), 'utf8');
      const description = guides.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
      expect(description.length).toBeGreaterThan(0);
      expect(description.length).toBeLessThanOrEqual(180);
      expect(guides).toContain(LONG_PURPOSE.slice(-60));
      for (const empty of ['reference', 'plans']) expect(existsSync(path.join(build.dist, 'print', empty))).toBe(false);
      const manifest = JSON.parse(readFileSync(path.join(build.dist, 'print', 'manifest.json'), 'utf8')) as { documents: Array<{ name: string }> };
      expect(manifest.documents.map((doc) => doc.name)).toEqual(['adr', 'context', 'glossary', 'guides']);
    },
    BUILD_TIMEOUT,
  );
});
