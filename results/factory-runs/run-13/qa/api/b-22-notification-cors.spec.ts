import { expect, test } from '../support/fixtures.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';

// A preflight is answered for the route, whatever the id: the browser sends it before it knows the record.
const CLIENT_CALLS = [
  { method: 'GET', path: 'notifications' },
  { method: 'GET', path: 'notifications/unread' },
  { method: 'POST', path: 'notifications/any/read' },
  { method: 'POST', path: 'notifications/read-all' },
];

for (const call of CLIENT_CALLS)
  test(`B-22 AC-5: the web client may send ${call.method} /${call.path.replace('any', '{notificationId}')}`, async ({
    api,
  }) => {
    const response = await sendPreflight(api, call.path, call.method);

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, call.method);
  });
