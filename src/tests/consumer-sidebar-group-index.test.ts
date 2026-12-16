/**
 * A sidebar the consumer wrote marks a group's index link (ADR-0091).
 *
 * The first half holds the config-time reading of the mark to its rules without a
 * build. The second half builds the chrome fixture with a hand-written sidebar and
 * reads the HTML, with the same sidebar unmarked as its control.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { marksGroupIndex } from '../lib/consumer-sidebar.js';
import { asTitleIndexGroup } from '../components/sidebar/sidebar-data.js';
import { GROUP_INDEX_ATTR } from '../lib/route-shaping.js';
import { buildChromeFixture, sidebarFragment } from './fixtures/chrome/harness.mjs';

const BUILD_TIMEOUT = 240_000;
const INDEX = { [GROUP_INDEX_ATTR]: '' };

describe('reading the mark at config time', () => {
  it('finds a mark on the first item of a group, at any depth', () => {
    expect(marksGroupIndex([{ label: 'G', items: [{ label: 'Overview', link: '/g/', attrs: INDEX }, 'g/page'] }], 'sidebar')).toBe(true);
    expect(
      marksGroupIndex(
        [{ label: 'G', items: ['g/page', { label: 'Inner', items: [{ slug: 'g/inner', attrs: INDEX }] }] }],
        'sidebar',
      ),
    ).toBe(true);
  });

  it('finds none in a sidebar without one, in no sidebar, and in the options object', () => {
    expect(marksGroupIndex([{ label: 'G', items: ['g', { label: 'Page', link: '/g/page/', attrs: { class: 'x' } }] }], 'sidebar')).toBe(false);
    expect(marksGroupIndex([{ label: 'G', items: [{ autogenerate: { directory: 'docs/g' } }] }], 'sidebar')).toBe(false);
    expect(marksGroupIndex(undefined, 'sidebar')).toBe(false);
    expect(marksGroupIndex({ titleIsIndex: true }, 'sidebar')).toBe(false);
  });

  it('refuses a mark the renderer would drop, and names the item', () => {
    expect(() => marksGroupIndex([{ label: 'Top', link: '/', attrs: INDEX }], 'sidebar')).toThrow(
      '[dk-config] sidebar[0] ("Top"): "data-dk-group-index" marks the index link of a group, so it must be the first item of a group\'s items',
    );
    expect(() =>
      marksGroupIndex([{ label: 'G', items: ['g/page', { label: 'Overview', link: '/g/', attrs: INDEX }] }], 'starlight.sidebar'),
    ).toThrow('[dk-config] starlight.sidebar[0].items[1] ("Overview")');
    expect(() => marksGroupIndex([{ label: 'G', items: [{ label: 'Inner', items: [], attrs: INDEX }] }], 'sidebar')).toThrow(
      'marks a link, not a group',
    );
    expect(() => marksGroupIndex([{ label: 'G', items: [{ label: 'Auto', autogenerate: { directory: 'g' }, attrs: INDEX }] }], 'sidebar')).toThrow(
      'sidebar[0].items[0]: "data-dk-group-index" marks a link, not a group',
    );
    expect(() => marksGroupIndex([{ label: 'G', items: [{ label: 'Auto', autogenerate: { directory: 'g', attrs: INDEX } }] }], 'sidebar')).toThrow(
      '[dk-config] sidebar[0].items[0].autogenerate.attrs',
    );
  });
});

describe('the renderer reads a marked group without a directory', () => {
  const link = (href: string, attrs: Record<string, string> = {}) =>
    ({ type: 'link', label: href, href, isCurrent: false, badge: undefined, attrs }) as const;
  const group = (entries: ReturnType<typeof link>[]) =>
    ({ type: 'group', label: 'G', entries, collapsed: true, badge: undefined }) as const;

  it('takes the first link as the index, and names the group by its address', () => {
    const one = asTitleIndexGroup(group([link('/base/g/', INDEX), link('/base/g/page/')]) as never);
    const other = asTitleIndexGroup(group([link('/base/h/', INDEX)]) as never);
    expect(one?.index.href).toBe('/base/g/');
    expect(one?.rest.map((entry) => (entry.type === 'link' ? entry.href : ''))).toEqual(['/base/g/page/']);
    expect(one?.id).toMatch(/^dk-group-[^\s/]+$/);
    expect(one?.id).not.toBe(other?.id);
  });

  it('leaves an unmarked group on the plain toggle', () => {
    expect(asTitleIndexGroup(group([link('/base/g/'), link('/base/g/page/')]) as never)).toBeNull();
  });
});

/**
 * Logical groups that are not folders: "Handbook" mixes pages of two folders, and its
 * nested group has an index page from a third place. "Loose" has no index.
 */
const consumerSidebar = (attrs: Record<string, string> | undefined) => [
  {
    label: 'Handbook',
    collapsed: true,
    items: [
      { label: 'Overview', slug: 'guides', ...(attrs ? { attrs } : {}) },
      { label: 'Start', slug: 'guides/getting-started' },
      {
        label: 'Writing',
        collapsed: true,
        items: [
          { label: 'About writing', slug: 'guides/authoring', ...(attrs ? { attrs } : {}) },
          { label: 'Style', slug: 'guides/authoring/style' },
          { label: 'The reader', slug: 'context/audience/reader' },
        ],
      },
    ],
  },
  { label: 'Loose', collapsed: true, items: [{ label: 'First note', slug: 'reference/notes/first' }] },
];

describe('a hand-written sidebar with marked group indexes, as built', () => {
  function built(attrs: Record<string, string> | undefined) {
    const build = buildChromeFixture({ options: { sidebar: consumerSidebar(attrs) } });
    expect(build.status, build.output).toBe(0);
    return (rel: string) => readFileSync(path.join(build.dist, rel), 'utf8');
  }
  const labelTag = (html: string, href: string) => new RegExp(`<a href="${href}"[^>]*\\bdk-group__label\\b[^>]*>`).exec(html)?.[0];

  it(
    'a group label links to its index, at both depths, and the index is not listed again',
    () => {
      const page = built(INDEX);
      const html = sidebarFragment(page('guides/authoring/style/index.html'));
      expect(labelTag(html, '/doc-kitty/guides/')).toBeDefined();
      expect(labelTag(html, '/doc-kitty/guides/authoring/')).toBeDefined();
      expect(html).toMatch(/dk-group__label[^>]*>\s*<span[^>]*>Handbook</);
      expect(html).toMatch(/dk-group__label[^>]*>\s*<span[^>]*>Writing</);
      expect(html).not.toContain('>Overview<');
      expect(html).not.toContain('>About writing<');
      expect(html.match(/href="\/doc-kitty\/guides\/"/g)).toHaveLength(1);
      expect(html).not.toContain(GROUP_INDEX_ATTR);
    },
    BUILD_TIMEOUT,
  );

  it(
    'the label is the current page on the index, and its group is open there',
    () => {
      const page = built(INDEX);
      const onIndex = sidebarFragment(page('guides/authoring/index.html'));
      expect(labelTag(onIndex, '/doc-kitty/guides/authoring/')).toContain('aria-current="page"');
      expect(labelTag(onIndex, '/doc-kitty/guides/')).not.toContain('aria-current');
      // Both groups on the path are open; each `details` has its own id.
      const open = [...onIndex.matchAll(/<details id="([^"]+)"[^>]*\bopen\b/g)].map((match) => match[1]);
      expect(open).toHaveLength(2);
      expect(new Set(open).size).toBe(2);
      // On a page of another group they start closed, as written.
      const elsewhere = sidebarFragment(page('reference/notes/first/index.html'));
      expect([...elsewhere.matchAll(/<details id="[^"]+"[^>]*\bopen\b/g)]).toHaveLength(0);
    },
    BUILD_TIMEOUT,
  );

  it(
    'a group with no marked index keeps the plain toggle, and the order is as written',
    () => {
      const html = sidebarFragment(built(INDEX)('guides/getting-started/index.html'));
      expect(html).toMatch(/<summary[^>]*>\s*<span class="group-label[^"]*">\s*<span class="large[^"]*">Loose</);
      const hrefs = [...html.matchAll(/<a href="\/doc-kitty\/([^"]*)"/g)].map((match) => match[1]);
      expect(hrefs).toEqual([
        'guides/',
        'guides/getting-started/',
        'guides/authoring/',
        'guides/authoring/style/',
        'context/audience/reader/',
        'reference/notes/first/',
      ]);
    },
    BUILD_TIMEOUT,
  );

  it(
    'previous and next still pass through the index',
    () => {
      const html = built(INDEX)('guides/getting-started/index.html');
      expect(html).toMatch(/<a href="\/doc-kitty\/guides\/" rel="prev"/);
      expect(html).toMatch(/<a href="\/doc-kitty\/guides\/authoring\/" rel="next"/);
    },
    BUILD_TIMEOUT,
  );

  it(
    'control: the same sidebar with no mark is rendered as written, by Starlight',
    () => {
      const html = built(undefined)('guides/authoring/style/index.html');
      const fragment = sidebarFragment(html);
      expect(fragment).toContain('>Overview<');
      expect(fragment).toContain('>About writing<');
      expect(html).not.toContain('dk-group');
      expect(html).not.toMatch(/TitleAsIndexEnhancement/);
    },
    BUILD_TIMEOUT,
  );

  it(
    'a mark that is not a group\'s first item fails the build with the config message',
    () => {
      const build = buildChromeFixture({
        options: { sidebar: [{ label: 'G', items: ['guides/getting-started', { label: 'Overview', slug: 'guides', attrs: INDEX }] }] },
      });
      expect(build.status).not.toBe(0);
      expect(build.output).toContain('must be the first item of a group\'s items');
    },
    BUILD_TIMEOUT,
  );
});
