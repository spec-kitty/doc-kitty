import { defineConfig } from 'astro/config';
import { defineDocKittyIntegrations } from '@open-kitty/doc-toolkit/config';
import { specKittyTheme } from '@open-kitty/doc-toolkit/themes/spec-kitty/index.ts';
export default defineConfig({
  site: 'https://open-kitty.github.io', base: '/doc-kitty',
  integrations: defineDocKittyIntegrations({
    title: 'DocKitty', description: 'spike', base: '/doc-kitty', theme: specKittyTheme,
    repository: { provider: 'github', repo: 'open-kitty/doc-kitty', branch: 'main', siteDir: '.' },
    diagrams: true, markua: true, githubAlerts: true, indexBasename: ['README','index'], exclude: ['changelog/unreleased'],
  }),
});
