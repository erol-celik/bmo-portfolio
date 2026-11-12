import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  expect: { timeout: 8000 },
  use: { baseURL: 'http://localhost:4321/bmo-portfolio/' },
  webServer: {
    command: 'npx astro preview',
    url: 'http://localhost:4321/bmo-portfolio/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
