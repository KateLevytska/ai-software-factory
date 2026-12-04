import type { APIRequestContext, APIResponse } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { readBaseOrigin } from '../support/network.ts';

const BELOW_REDIRECT = 300;

/** Sends the preflight a browser sends before POSTing JSON with a token to the path. */
async function sendPostPreflight(api: APIRequestContext, path: string): Promise<APIResponse> {
  return api.fetch(path, {
    method: 'OPTIONS',
    headers: {
      origin: readBaseOrigin(),
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
    },
  });
}

/** Checks the preflight lets the web app's origin POST with the token and a JSON body. */
function expectPostAllowed(preflight: APIResponse): void {
  const headers = preflight.headers();
  const allowedHeaders = headers['access-control-allow-headers']?.toLowerCase();
  expect(headers['access-control-allow-origin']).toBe(readBaseOrigin());
  expect(headers['access-control-allow-methods']).toContain('POST');
  expect(allowedHeaders).toContain('authorization');
  expect(allowedHeaders).toContain('content-type');
}

test('B-08 AC-1: the web client may send POST /me/email-change', async ({ api }) => {
  const preflight = await sendPostPreflight(api, 'me/email-change');

  expect(preflight.status()).toBeLessThan(BELOW_REDIRECT);
  expectPostAllowed(preflight);
});

test('B-08 AC-2: the web client may send POST /me/email-change/confirm', async ({ api }) => {
  const preflight = await sendPostPreflight(api, 'me/email-change/confirm');

  expect(preflight.status()).toBeLessThan(BELOW_REDIRECT);
  expectPostAllowed(preflight);
});
