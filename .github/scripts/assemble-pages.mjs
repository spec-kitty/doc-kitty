// Assemble the one GitHub Pages artifact from the two sites (ADR-0092).
//
//   node .github/scripts/assemble-pages.mjs <site-dist> <example-dist> <out>
//
// Pages serves one artifact per repository. The toolkit docs site (site/dist,
// base /doc-kitty) goes to the artifact root; the example (example/dist, base
// /doc-kitty/example) goes under example/. The assembly FAILS when the toolkit
// site already emits anything under example/: one site would silently overwrite
// the other's pages.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

export const EXAMPLE_DIR = 'example';

/**
 * @param {{siteDist:string, exampleDist:string, out:string}} opts
 * @returns {{ok:true} | {ok:false, reason:string}}
 */
export function assemblePages({ siteDist, exampleDist, out }) {
  for (const [label, dir] of [['site dist', siteDist], ['example dist', exampleDist]]) {
    if (!existsSync(path.join(dir, 'index.html'))) return { ok: false, reason: `${label} ${dir} has no index.html: build it first` };
  }
  if (existsSync(path.join(siteDist, EXAMPLE_DIR))) {
    return {
      ok: false,
      reason: `${siteDist}/${EXAMPLE_DIR} exists: the toolkit site emits a route the example owns, and one would overwrite the other`,
    };
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(siteDist, out, { recursive: true });
  cpSync(exampleDist, path.join(out, EXAMPLE_DIR), { recursive: true });
  return { ok: true };
}

/** File count under a directory, for the summary line. */
function countFiles(dir) {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    n += statSync(p).isDirectory() ? countFiles(p) : 1;
  }
  return n;
}

function isMain() {
  try {
    return import.meta.url === new URL(`file://${process.argv[1]}`).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  const [siteDist, exampleDist, out] = process.argv.slice(2);
  if (!siteDist || !exampleDist || !out) {
    process.stderr.write('Usage: assemble-pages <site-dist> <example-dist> <out>\n');
    process.exit(2);
  }
  const result = assemblePages({ siteDist, exampleDist, out });
  if (!result.ok) {
    process.stderr.write(`assemble-pages: FAIL — ${result.reason}\n`);
    process.exit(1);
  }
  process.stdout.write(`assemble-pages: OK — ${out}: the toolkit site at the root, the example under ${EXAMPLE_DIR}/ (${countFiles(out)} files)\n`);
}
