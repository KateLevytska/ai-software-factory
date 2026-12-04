// B-22 AC-3: POST /test/delivery-failures sets how many deliveries to an address fail.
import { describe, expect, it } from 'vitest';
import { testApp } from '../../support/app.ts';
import { postDeliveryFailure } from '../../support/notifications.ts';

describe('POST /test/delivery-failures', () => {
  it('B-22 AC-3: sets and clears the failures of an address; more than five or a bad address is 422', async () => {
    const app = await testApp();
    const body = { email: 'a@example.com', times: 5 };

    expect((await postDeliveryFailure(app, body)).statusCode).toBe(204);
    expect((await postDeliveryFailure(app, { ...body, times: 0 })).statusCode).toBe(204);
    expect((await postDeliveryFailure(app, { ...body, times: 6 })).statusCode).toBe(422);
    expect((await postDeliveryFailure(app, { ...body, email: 'nope' })).statusCode).toBe(422);
  });

  it('B-22 AC-3: without test support the route is 404', async () => {
    const app = await testApp({ enableTestSupport: false });

    const response = await postDeliveryFailure(app, { email: 'a@example.com', times: 1 });

    expect(response.statusCode).toBe(404);
  });
});
