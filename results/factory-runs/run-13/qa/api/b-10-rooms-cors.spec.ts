import { expect, test } from '../support/fixtures.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';

interface PreflightRow {
  method: string;
  route: string;
  path: string;
}

// A preflight is answered for the route, whatever the id: the browser sends it before it knows the record.
const PREFLIGHT_ROWS: PreflightRow[] = [
  { method: 'GET', route: '/admin/hotels/{hotelId}/rooms', path: 'admin/hotels/any/rooms' },
  { method: 'POST', route: '/admin/hotels/{hotelId}/rooms', path: 'admin/hotels/any/rooms' },
  { method: 'GET', route: '/admin/rooms/{roomId}', path: 'admin/rooms/any' },
  { method: 'PUT', route: '/admin/rooms/{roomId}', path: 'admin/rooms/any' },
];

for (const row of PREFLIGHT_ROWS) {
  test(`B-10 AC-1: the web client may send ${row.method} ${row.route}`, async ({ api }) => {
    const response = await sendPreflight(api, row.path, row.method);

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, row.method);
  });
}
