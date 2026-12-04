import { DeskAnswer } from '../support/desk-answers.ts';
import { expect, test } from '../support/fixtures.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';

// A preflight is answered for the route, whatever the id: the browser sends it before it knows the record.
for (const answer of Object.values(DeskAnswer))
  test(`B-19 AC-1: the web client may send POST /desk/bookings/{bookingId}/${answer}`, async ({
    api,
  }) => {
    const response = await sendPreflight(api, `desk/bookings/any/${answer}`, 'POST');

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, 'POST');
  });
