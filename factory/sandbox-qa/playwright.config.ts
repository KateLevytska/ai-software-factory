// Projects of one runner: "api" (request context on API_URL, no browser), "e2e" (Chromium on
// BASE_URL) and "sessions" (signs one user of each role in and saves its browser state in .auth/,
// with which the Factory's design review opens the screens behind sign-in). The product under
// test runs elsewhere.
import { defineConfig } from '@playwright/test';

const addSlash = (url: string): string => (url.endsWith('/') ? url : `${url}/`);
const browserUse = {
  baseURL: addSlash(process.env['BASE_URL'] ?? 'http://localhost:4200'),
  browserName: 'chromium',
} as const;
/**
 * A whole suite runs against a product under load: Playwright's default of 30 s per test made
 * whole files time out in their setup, which counted as QA bugs (run-8, G04).
 */
const TEST_TIMEOUT_MS = 180_000;

export default defineConfig({
  forbidOnly: true, // QA-STRUCT-02
  retries: 0, // a failing test is a finding, not something to retry away
  timeout: TEST_TIMEOUT_MS,
  reporter: 'line',
  globalTeardown: './teardown/global-teardown.ts', // QA-DATA-07: sweep the leftovers of a run
  use: { trace: 'retain-on-failure' },
  projects: [
    {
      name: 'api',
      testDir: 'api',
      use: { baseURL: addSlash(process.env['API_URL'] ?? 'http://127.0.0.1:3000') },
    },
    { name: 'e2e', testDir: 'e2e', use: browserUse },
    { name: 'sessions', testDir: 'sessions', testMatch: '*.setup.ts', use: browserUse },
  ],
});
