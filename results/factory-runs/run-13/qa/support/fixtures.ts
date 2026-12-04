import type { APIRequestContext } from '@playwright/test';
import { test as cleanup } from './fixtures/cleanup.ts';

export { expect } from '@playwright/test';

/** `api`: the request context on API_URL of the `api` project; `made`: what the test creates and the teardown deletes. */
export const test = cleanup.extend<{ api: APIRequestContext }>({
  api: async ({ request }, use) => {
    await use(request);
  },
});
