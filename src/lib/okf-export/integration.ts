import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import process from 'node:process';
import type { AstroIntegration } from 'astro';
import { DK_OPENAPI_ENV } from '../internal-env.mjs';
import { readPublication } from '../openapi/publication.js';
import type { IndexBasenameOption } from '../metadata.js';
import { exportOkfToDisk } from './disk.mjs';

/**
 * Write the OKF bundle to `dist/okf/` (#178, FR-018) on every build. It reads the
 * graph file `doc-kitty:content-graph` already wrote and the docs tree; it never
 * rebuilds relations (C-010). Appended unconditionally by `defineDocKittyIntegrations`,
 * after `sitemapOrderIntegration()`, with no option to turn it off. Drafts are not in
 * the graph, so they are not in the bundle.
 */
export function okfExportIntegration(
  docsDir: string,
  indexBasename: IndexBasenameOption | undefined,
  tomAnnexOptedIn = false,
): AstroIntegration {
  let base = '';
  let siteUrl = '';
  return {
    name: 'doc-kitty:okf-export',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base ?? '';
        // origin only; exportOkfBundle composes origin + base (#237)
        siteUrl = config.site ?? '';
      },
      'astro:build:done': ({ dir, logger }) => {
        const distDir = fileURLToPath(dir);
        const graphFile = path.join(distDir, 'api', 'content-graph.json');
        // The graph is always on, so a missing file is a misconfiguration: say so, still failing the build.
        if (!existsSync(graphFile)) {
          throw new Error(
            `doc-kitty:okf-export: content graph not found at ${graphFile}. The OKF export reads the ` +
              'graph that the doc-kitty:content-graph route writes to /api/content-graph.json; make sure ' +
              'that route is not filtered out and that the build writes its client output under this directory ' +
              '(check build.client and the adapter output).',
          );
        }
        // The evidence index (#401) is built only with `tomAnnex: true` on a site with classified pages; its absence is normal.
        // A site that did not opt in exports none, even if a stale file sits in the output directory.
        const annexFile = path.join(distDir, 'api', 'tom-annex.json');
        const tomAnnex = tomAnnexOptedIn && existsSync(annexFile) ? readFileSync(annexFile, 'utf8') : undefined;
        const bundle = exportOkfToDisk({
          graphFile,
          docsDir,
          outDir: path.join(distDir, 'okf'),
          options: { indexBasename, base, siteUrl, openapi: readPublication(process.env[DK_OPENAPI_ENV]), tomAnnex },
        });
        logger.info(`wrote ${bundle.size} file(s) to okf/`);
      },
    },
  };
}
