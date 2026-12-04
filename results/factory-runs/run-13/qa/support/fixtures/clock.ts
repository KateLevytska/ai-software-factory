import { test as base } from '@playwright/test';
import type { APIResponse } from '@playwright/test';
import { hasStatus, HttpStatus } from '../http.ts';

export interface TestClockControl {
  /** Sets the product's now to an instant and checks it was set. */
  setNow(instant: string): Promise<void>;
}

/**
 * `clock`: moves the product's now; its teardown gives the real clock back whatever the test did
 * (QA-DATA-02), because every test of the suite shares the one product.
 */
export const test = base.extend<{ clock: TestClockControl }>({
  clock: async ({ request }, use) => {
    const control: TestClockControl = {
      async setNow(instant) {
        const response = await request.put('test/clock', { data: { now: instant } });
        if (!hasStatus(response, HttpStatus.Ok))
          throw new Error(
            `PUT /test/clock answered ${response.status()}: ${await response.text()}`
          );
      },
    };
    let reset: APIResponse | undefined;
    try {
      await use(control);
    } finally {
      reset = await request.delete('test/clock');
    }
    if (!hasStatus(reset, HttpStatus.NoContent))
      throw new Error(`DELETE /test/clock answered ${reset.status()}`);
  },
});
