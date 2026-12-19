// The toolkit docs site's generic artifact gate (ADR-0092, NFR-003).
//
//   node .github/scripts/assert-site-artifacts.mjs <dist> --docs <docs-dir> \
//     --site <origin> --base <base>
//
// The example has its own, example-specific gate (src/scripts/assert-build-
// artifacts.mjs: page counts, Gherkin, OpenAPI, Markua…). The toolkit site needs
// only what every published DocKitty site must have:
//   - sitemap-index.xml and its sitemaps, every URL under <origin><base>/;
//   - llms.txt, naming pages under <origin><base>/;
//   - api/index.json, valid JSON with one record per entry;
//   - rss.xml;
//   - no page on a draft route (the live build sets drafts off). The draft
//     routes come from the toolkit's own rule, draftRoutesOf, which the build
//     and the link gates use too.
// Pure Node, so `node --test` proves it on a fixture dist.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { draftRoutesOf } from '../../src/lib/draft-publication.mjs';

const INDEX_BASENAMES = ['README', 'index'];

/**
 * @param {{dist:string, docs:string, site:string, base:string}} opts
 * @returns {string[]} problems; empty means the gate passes.
 */
export function checkSiteArtifacts({ dist, docs, site, base }) {
  const problems = [];
  const prefix = `${site.replace(/\/+$/, '')}${base.replace(/\/+$/, '')}/`;
  const read = (rel) => {
    const p = path.join(dist, rel);
    if (!existsSync(p)) {
      problems.push(`${rel} is missing`);
      return undefined;
    }
    return readFileSync(p, 'utf8');
  };

  const index = read('sitemap-index.xml');
  if (index !== undefined) {
    const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (maps.length === 0) problems.push('sitemap-index.xml lists no sitemap');
    let urls = 0;
    for (const map of maps) {
      if (!map.startsWith(prefix)) {
        problems.push(`sitemap-index.xml: ${map} is not under ${prefix}`);
        continue;
      }
      const body = read(map.slice(prefix.length));
      if (body === undefined) continue;
      for (const [, loc] of body.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        urls += 1;
        if (!loc.startsWith(prefix)) problems.push(`${map}: ${loc} is not under ${prefix}`);
      }
    }
    if (maps.length > 0 && urls === 0) problems.push('the sitemaps list no page');
  }

  const llms = read('llms.txt');
  if (llms !== undefined && !llms.includes(prefix)) problems.push(`llms.txt names no page under ${prefix}`);

  const api = read('api/index.json');
  if (api !== undefined) {
    try {
      const doc = JSON.parse(api);
      const entries = Array.isArray(doc.entries) ? doc.entries : Array.isArray(doc.pages) ? doc.pages : undefined;
      if (!entries || entries.length === 0) problems.push('api/index.json lists no page');
      else if (typeof doc.count === 'number' && doc.count !== entries.length) {
        problems.push(`api/index.json: count ${doc.count} differs from its ${entries.length} entries`);
      }
    } catch (err) {
      problems.push(`api/index.json is not valid JSON: ${err.message}`);
    }
  }

  const rss = read('rss.xml');
  if (rss !== undefined && !/<rss\b/.test(rss)) problems.push('rss.xml is not an RSS document');

  for (const route of draftRoutesOf(docs, INDEX_BASENAMES)) {
    const page = path.join(dist, route, 'index.html');
    if (existsSync(page)) {
      problems.push(`the draft route ${route} was built (${route.slice(1)}index.html); the live build sets DK_PUBLISH_DRAFTS=off`);
    }
  }

  return problems;
}

function parseArgs(argv) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--docs') opts.docs = argv[++i];
    else if (a === '--site') opts.site = argv[++i];
    else if (a === '--base') opts.base = argv[++i];
    else rest.push(a);
  }
  opts.dist = rest[0];
  return opts;
}

function isMain() {
  try {
    return import.meta.url === new URL(`file://${process.argv[1]}`).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.dist || !opts.docs || !opts.site || !opts.base) {
    process.stderr.write('Usage: assert-site-artifacts <dist> --docs <dir> --site <origin> --base <base> \n');
    process.exit(2);
  }
  const problems = checkSiteArtifacts(opts);
  if (problems.length > 0) {
    for (const p of problems) process.stderr.write(`assert-site-artifacts: FAIL — ${p}\n`);
    process.exit(1);
  }
  process.stdout.write(`assert-site-artifacts: OK — ${opts.dist} has its sitemaps, llms.txt, api/index.json and rss.xml under ${opts.site}${opts.base}/, and no draft page\n`);
}
