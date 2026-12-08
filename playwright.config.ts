import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a running site (npm run dev, or the production build).
 * Reseed first: npm run seed:reset. Set PW_CHANNEL=chrome to use an installed Google Chrome.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  outputDir: 'e2e/.results',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    channel: process.env.PW_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], deviceScaleFactor: 2, channel: process.env.PW_CHANNEL || undefined }, testMatch: /mobile\.spec\.ts/ },
  ],
});
