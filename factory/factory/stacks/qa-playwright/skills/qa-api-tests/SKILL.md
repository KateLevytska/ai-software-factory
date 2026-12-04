---
name: qa-api-tests
description: Shows how the QA Agent writes black-box API tests on the qa-playwright stack - the Playwright request context on API_URL, users and data created through the API, status and problem-details assertions, rule tags and parallel-request races. Use when a QA task verifies server behaviour.
---

# API acceptance tests with Playwright

Rules: QA-BOX-01 … QA-BOX-03, QA-TRACE-01, QA-TRACE-02, QA-DATA-01, QA-DATA-03, QA-API-01 … QA-API-03.

## Fixtures (`support/fixtures.ts`)

- The `api` project of `playwright.config.ts` sets `baseURL` to `API_URL`; requests use relative paths (`request.post('bookings', …)`). No URL in code (QA-BOX-03).
- `customer`: a fresh user obtained through the public API, never a shared account.
- `freeRoom`: a room created through the documented test-support endpoint, unique per test (QA-DATA-02), named `QA …`.
- `made`: the ids the test made. Every helper that creates data pushes what it made there; the fixture's teardown deletes it for good with `POST /test/cleanup`, after a failure too (QA-DATA-07). A new helper that creates data registers it the same way; after the run `teardown/global-teardown.ts` sweeps any leftover.
- Stays from `support/dates.ts`: computed from today in the location zone (QA-DATA-03).
- The admin of the installation: `process.env.ADMIN_EMAIL` and `process.env.ADMIN_PASSWORD`, which the Factory passes to the suites. No fallback value in code (QA-BOX-03); without them the test fails in setup.
- `curl "$API_URL/health"` may probe the running product; any other host is refused.

## A test

```ts
import { expect, test } from '../support/fixtures.ts';
import { buildStay } from '../support/dates.ts';

test('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', async ({ api, customer, freeRoom }) => {
  const headers = { authorization: `Bearer ${customer.token}` };
  const first = await api.post('bookings', { headers, data: { roomId: freeRoom.id, guests: 2, ...buildStay({ fromToday: 30, nights: 3 }) } });
  expect(first.status()).toBe(201);

  const second = await api.post('bookings', { headers, data: { roomId: freeRoom.id, guests: 2, ...buildStay({ fromToday: 32, nights: 2 }) } });

  expect(second.status()).toBe(409);
  expect((await second.json()).rule).toBe(RuleId.BkgInv001); // support/rule-id.ts, generated (QA-CQ-12)
});
```

- Assert the status **and** the part of the body the AC is about (QA-API-01, QA-API-02).
- Tag the domain rule (QA-TRACE-02).

## Races

```ts
const body = { roomId: freeRoom.id, guests: 2, ...buildStay({ fromToday: 60, nights: 2 }) };
const responses = await Promise.all(Array.from({ length: 5 }, () => api.post('bookings', { headers, data: body })));
expect(responses.map(response => response.status()).sort()).toEqual([201, 409, 409, 409, 409]);
const refused = responses.find(response => response.status() === HttpStatus.Conflict);
expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001); // the statuses alone pass for a broken body (QA-API-04)
```

Real parallel requests, not a loop (QA-API-03). If more than one succeeds, that is a defect of the task that owns the write path.

## Browser access (CORS)

The API is called from the web client on another origin (`BASE_URL`), so a browser asks first (a preflight) whether the method and headers are allowed; an API test does not ask, and a missing method stays unseen until a browser test fails. For every operation the verified task adds or changes whose method is not `GET`, `HEAD` or `POST` (`PUT`, `PATCH`, `DELETE`), and for any request with a JSON or multipart body or an `authorization` header, one test sends the preflight the browser sends and asserts the answer:

```ts
test('B-04 AC-2: the web client may send PATCH /me', async ({ api }) => {
  const origin = new URL(readRequiredEnv('BASE_URL')).origin; // support/env.ts: throws when unset (QA-BOX-03)
  const preflight = await api.fetch('me', {
    method: 'OPTIONS',
    headers: {
      origin,
      'access-control-request-method': 'PATCH',
      'access-control-request-headers': 'authorization,content-type',
    },
  });
  expect(preflight.status()).toBeLessThan(300);
  expect(preflight.headers()['access-control-allow-origin']).toBe(origin);
  expect(preflight.headers()['access-control-allow-methods']).toContain('PATCH');
  expect(preflight.headers()['access-control-allow-headers']?.toLowerCase()).toContain('authorization');
});
```

- One table-driven test over the task's operations (QA-CQ-03), titled by the AC whose operation it opens to the client.
- A method missing from `access-control-allow-methods` is a defect of the backend task that configures CORS (the application's setup), not of the frontend that hits it.

## Don't

Import product code, touch the database, wait on a timer, or hard-code ids that only exist in one environment (QA-BOX-01, QA-BOX-02, QA-DATA-01).
