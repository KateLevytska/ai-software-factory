import { test as base } from '../fixtures.ts';
import { readApiUrl } from '../network.ts';

export { expect } from '@playwright/test';

/**
 * The browser project's `baseURL` is the web app; the test data of a journey (users, their
 * cleanup) goes to the API. Only `request` is replaced, by a context on API_URL: `api` and
 * `made` of the shared fixtures then use it.
 */
export const test = base.extend({
  request: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: readApiUrl() });
    await use(context);
    await context.dispose();
  },
});
