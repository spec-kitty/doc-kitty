// Proof of the toolkit site's artifact gate on one fixture: the complete dist
// passes, and each defect planted in a copy of it is reported.
// Runnable offline: `node --test .github/scripts/*.test.mjs`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkSiteArtifacts, routeOf } from './assert-site-artifacts.mjs';

const SITE = 'https://open-kitty.github.io';
const BASE = '/doc-kitty';
const PREFIX = `${SITE}${BASE}/`;

const page = (status) => `---\ntitle: T\ndescription: D\ndoc_status: ${status}\n---\n\n# T\n`;

/** A docs tree and a dist built from it; `mutate(dist, docs)` plants a defect. */
function fixture(mutate = () => {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'site-artifacts-'));
  const docs = path.join(root, 'docs');
  const dist = path.join(root, 'dist');
  const w = (base, rel, body) => {
    mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
    writeFileSync(path.join(base, rel), body);
  };
  w(docs, 'README.md', page('active'));
  w(docs, 'guides/a.md', page('active'));
  w(docs, 'plans/wip.md', page('draft'));
  w(docs, 'changelog/unreleased/x.md', page('draft'));
  w(dist, 'index.html', '<html></html>');
  w(dist, 'guides/a/index.html', '<html></html>');
  w(dist, 'sitemap-index.xml', `<sitemapindex><sitemap><loc>${PREFIX}sitemap-0.xml</loc></sitemap></sitemapindex>`);
  w(dist, 'sitemap-0.xml', `<urlset><url><loc>${PREFIX}</loc></url><url><loc>${PREFIX}guides/a/</loc></url></urlset>`);
  w(dist, 'llms.txt', `# Site\n\n- [A](${PREFIX}guides/a/)\n`);
  w(dist, 'api/index.json', JSON.stringify({ count: 2, pages: [{}, {}] }));
  w(dist, 'rss.xml', '<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>');
  mutate(dist, docs, w);
  return { root, run: () => checkSiteArtifacts({ dist, docs, site: SITE, base: BASE, exclude: ['changelog/unreleased'] }) };
}

function withFixture(mutate, assertion) {
  const f = fixture(mutate);
  try {
    assertion(f.run());
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
}

test('routeOf maps a docs file to its route directory', () => {
  assert.equal(routeOf('README.md'), '');
  assert.equal(routeOf('guides/README.md'), 'guides');
  assert.equal(routeOf('guides/a.md'), 'guides/a');
});

test('the complete fixture dist passes (positive control)', () => {
  withFixture(undefined, (problems) => assert.deepEqual(problems, []));
});

const DEFECTS = [
  ['a missing llms.txt', (dist) => rmSync(path.join(dist, 'llms.txt')), /llms\.txt is missing/],
  ['a missing api/index.json', (dist) => rmSync(path.join(dist, 'api/index.json')), /api\/index\.json is missing/],
  ['a missing rss.xml', (dist) => rmSync(path.join(dist, 'rss.xml')), /rss\.xml is missing/],
  ['a missing sitemap-index.xml', (dist) => rmSync(path.join(dist, 'sitemap-index.xml')), /sitemap-index\.xml is missing/],
  [
    'a sitemap URL without the base',
    (dist, _docs, w) => w(dist, 'sitemap-0.xml', `<urlset><url><loc>${SITE}/guides/a/</loc></url></urlset>`),
    /is not under/,
  ],
  ['an empty agent index', (dist, _docs, w) => w(dist, 'api/index.json', '{"count":0,"pages":[]}'), /lists no page/],
  ['a built draft page', (dist, _docs, w) => w(dist, 'plans/wip/index.html', '<html></html>'), /the draft plans\/wip\.md was built/],
];

for (const [name, mutate, expected] of DEFECTS) {
  test(`reports ${name}`, () => {
    withFixture(mutate, (problems) => assert.ok(problems.some((p) => expected.test(p)), problems.join('\n') || '(no problem reported)'));
  });
}

test('an excluded folder of drafts is not a defect', () => {
  withFixture((dist, _docs, w) => w(dist, 'changelog/unreleased/x/index.html', '<html></html>'), (problems) => {
    assert.deepEqual(problems, []);
  });
});
