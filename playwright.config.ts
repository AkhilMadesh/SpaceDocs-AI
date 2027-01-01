import { defineConfig, devices } from '@playwright/test';

// End-to-end tests need a running app and a real Supabase project.
// Set PLAYWRIGHT_BASE_URL, E2E_EMAIL, and E2E_PASSWORD to run the account tests.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
