import { defineConfig, devices } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:3311';
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4411';

export default defineConfig({
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'reports/html' }]],
  use: {
    baseURL: BASE_URL,
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'api', testDir: './api', use: { baseURL: API_URL } },
    { name: 'e2e', testDir: './e2e', testIgnore: /mobile\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: BASE_URL } },
    { name: 'mobile', testDir: './e2e', testMatch: /mobile\.spec\.ts/, use: { ...devices['Pixel 7'], baseURL: BASE_URL } },
  ],
  // Starts the backend and the frontend unless they already run.
  webServer: [
    {
      command: 'npm --prefix ../backend start',
      url: `${API_URL}/api/health`,
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm --prefix ../frontend start',
      url: BASE_URL,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
