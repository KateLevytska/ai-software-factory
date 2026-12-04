import { test as base } from '@playwright/test';
import type { Made } from '../accounts.ts';
import { hasStatus, HttpStatus } from '../http.ts';

/**
 * `made`: the ids a test made; the teardown after `use` runs whether the test passed or failed and
 * deletes them for good with POST /test/cleanup (QA-DATA-07). Until the product has that operation
 * (B-03) it answers 404 and the global sweep is the only cleanup; any other failure is an error.
 */
export const test = base.extend<{ made: Made }>({
  made: async ({ request }, use) => {
    const made: Made = { userIds: [], photoIds: [], hotelIds: [] };
    await use(made);
    const response = await request.post('test/cleanup', { data: made });
    if (!hasStatus(response, HttpStatus.Ok) && !hasStatus(response, HttpStatus.NotFound))
      throw new Error(`POST /test/cleanup answered ${response.status()}`);
  },
});
