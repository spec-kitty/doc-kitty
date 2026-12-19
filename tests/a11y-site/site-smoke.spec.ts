// Accessibility smoke for the toolkit docs site (ADR-0092, NFR-004): no serious
// or critical WCAG 2.2 AA violation on the hub, a guide and an ADR, in both
// colour schemes. The positive control runs the same axe setup on a page with a
// known violation, so a silent axe cannot pass this lane.
// #297 (Expressive Code's late tabindex) is waited out, not ignored.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { WCAG_TAGS } from '../a11y/routes';

const BLOCKING = new Set(['serious', 'critical']);
const PAGES = [
  ['hub', '/doc-kitty/'],
  ['guide', '/doc-kitty/guides/consumer-setup/'],
  ['ADR', '/doc-kitty/adr/0092-publish-the-toolkit-docs-site/'],
] as const;

/**
 * Expressive Code makes an overflowing block focusable (`tabindex="0"`) only
 * after a debounce and an idle callback (#297). Wait for it, so axe judges the
 * page as a reader meets it, not the instant before the script runs.
 */
async function codeBlocksSettled(page: Page) {
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll<HTMLElement>('.expressive-code pre')].every(
        (pre) => pre.scrollWidth <= pre.clientWidth || pre.hasAttribute('tabindex'),
      ),
    undefined,
    { timeout: 10_000 },
  );
}

async function blocking(page: Page) {
  const results = await new AxeBuilder({ page }).withTags([...WCAG_TAGS]).analyze();
  return results.violations
    .filter((v) => BLOCKING.has(v.impact ?? ''))
    .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')) }));
}

for (const [name, path] of PAGES) {
  test(`axe: the ${name} has no serious or critical WCAG 2.2 AA violation`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status(), `${path} is served`).toBe(200);
    await codeBlocksSettled(page);
    expect(await blocking(page)).toEqual([]);
  });
}

test('positive control: the same axe setup reports a known violation', async ({ page }) => {
  await page.goto('/doc-kitty/', { waitUntil: 'load' });
  await page.evaluate(() => {
    const img = document.createElement('img');
    img.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    document.querySelector('main')?.prepend(img);
  });
  const found = await blocking(page);
  expect(found.map((v) => v.id)).toContain('image-alt');
});
