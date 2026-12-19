import { defineConfig, devices } from '@playwright/test';

// Accessibility smoke for the toolkit's own docs site (ADR-0092, NFR-004).
//
// The example's lane (playwright.config.ts) covers the toolkit's components in
// depth. This one checks the deployed toolkit site itself: its hub, a guide and
// an ADR, in both colour schemes, built with drafts off as it ships. It serves
// site/dist under /doc-kitty with the same static server as the example lane.
const PORT = Number(process.env.A11Y_SITE_PORT ?? 4331);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/a11y-site',
  fullyParallel: false,
  workers: process.env.CI ? 1 : undefined,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      args: process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
    },
  },
  projects: [
    { name: 'site-light', use: { ...devices['Desktop Chrome'], colorScheme: 'light' } },
    { name: 'site-dark', use: { ...devices['Desktop Chrome'], colorScheme: 'dark' } },
  ],
  webServer: {
    command: 'node tests/a11y/serve-dist.mjs',
    url: `${BASE_URL}/doc-kitty/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: {
      A11Y_PORT: String(PORT),
      DK_A11Y_DIST: process.env.DK_A11Y_SITE_DIST ?? 'site/dist',
      DK_A11Y_EXPECT_DRAFTS: 'off',
      DK_A11Y_BASE: '/doc-kitty',
    },
  },
});
