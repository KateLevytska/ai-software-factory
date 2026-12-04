import { expect, test } from '../support/fixtures.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';

test('B-07 AC-2: the web client may send PUT /me', async ({ api }) => {
  const response = await sendPreflight(api, 'me', 'PUT');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'PUT');
});

test('B-07 AC-3: the web client may send PUT /me/photo', async ({ api }) => {
  const response = await sendPreflight(api, 'me/photo', 'PUT');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'PUT');
});

test('B-07 AC-4: the web client may send PUT /me/password', async ({ api }) => {
  const response = await sendPreflight(api, 'me/password', 'PUT');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'PUT');
});
