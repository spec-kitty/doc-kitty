// The DocKitty toolkit's own documentation site (ADR-0092).
//
// It renders the repository's `docs/` tree, the toolkit's install, adoption,
// architecture and decision docs, at https://open-kitty.github.io/doc-kitty/.
// The example site is built separately (example/) at /doc-kitty/example/, and
// the deploy workflow puts both into one Pages artifact, because GitHub Pages
// serves one artifact per repository.
//
// One build definition: CI's build-site lane and the deploy both run
// `pnpm build:site` (.github/actions/build-site), so what the PR gate checks is
// what ships. DK_PUBLISH_DRAFTS decides whether drafts are built; the deploy
// sets it `off`.
import { defineConfig } from 'astro/config';
import { defineDocKittyIntegrations } from '@open-kitty/doc-toolkit/config';
import { specKittyTheme } from '@open-kitty/doc-toolkit/themes/spec-kitty/index.ts';

const OWNER = 'open-kitty';
const REPO = 'doc-kitty';
const SITE = `https://${OWNER}.github.io`;
const BASE = `/${REPO}`;
const OUT_DIR = process.env.DK_OUTDIR ? `./${process.env.DK_OUTDIR}` : undefined;

export default defineConfig({
  site: SITE,
  base: BASE,
  ...(OUT_DIR ? { outDir: OUT_DIR } : {}),
  integrations: defineDocKittyIntegrations({
    title: 'DocKitty',
    description: 'Documentation of the DocKitty toolkit: install, adopt, author, operate.',
    base: BASE,
    // The docs tree lives at the repository root, outside this package.
    docsDir: '../docs',
    social: [{ icon: 'github', label: 'GitHub', href: `https://github.com/${OWNER}/${REPO}` }],
    theme: specKittyTheme,
    repository: { provider: 'github', repo: `${OWNER}/${REPO}`, branch: 'main', siteDir: 'site' },
    diagrams: true,
    markua: true,
    githubAlerts: true,
    indexBasename: ['README', 'index'],
    // Changelog fragments are entries, not pages (ADR-0072, ADR-0070).
    exclude: ['changelog/unreleased'],
    pdf: { site: true },
  }),
});
