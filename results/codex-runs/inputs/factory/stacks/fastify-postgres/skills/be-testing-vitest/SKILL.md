---
name: be-testing-vitest
description: Shows how backend tests are written on the fastify-postgres stack - Vitest with app.inject against PostgreSQL, a fixed clock, rows created per test, AC-first titles with rule tags, and race tests with Promise.all. Use in every backend task.
---

# Tests with Vitest

Rules: BE-TEST-01 … BE-TEST-06. Gates: `tests`, `coverage-new-files`, `ac-trace`, `domain-trace`.

## Layout

`test/features/<feature>/<topic>.test.ts`, one folder per feature that has a service (BE-TEST-01). Shared helpers in `test/support/`: `testApp()` builds the app with the real database (`TEST_DATABASE_URL`, migrated once) and a `createFixedClock('2027-03-01')`; factories insert the rows a test needs with unique values (BE-TEST-05, BE-TEST-06).

## Titles and rule tags

```ts
import { describe, expect, it } from 'vitest';
import { bookingBody, freeRoom, testApp, tokenFor } from '../../support/app.ts';

describe('POST /bookings', () => {
  it('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', async () => {
    const { app } = await testApp();
    const room = await freeRoom(app);
    const auth = { authorization: `Bearer ${await tokenFor(app)}` };
    await app.inject({ method: 'POST', url: '/bookings', headers: auth, payload: bookingBody(room, '2027-03-10', '2027-03-13') });

    const response = await app.inject({ method: 'POST', url: '/bookings', headers: auth, payload: bookingBody(room, '2027-03-12', '2027-03-14') });

    expect(response.statusCode).toBe(409);
    expect(response.json().rule).toBe(RuleId.BkgInv001);
  });

  it('B-02 AC-2: parallel requests for the same stay book once @BKG-INV-001', async () => {
    const { app } = await testApp();
    const room = await freeRoom(app);
    const auth = { authorization: `Bearer ${await tokenFor(app)}` };
    const request = () => app.inject({ method: 'POST', url: '/bookings', headers: auth, payload: bookingBody(room, '2027-04-01', '2027-04-03') });
    const codes = (await Promise.all([request(), request()])).map(response => response.statusCode).sort();
    expect(codes).toEqual([201, 409]);
  });
});
```

- The title starts with the AC id; the domain rule is a tag in brackets (BE-TEST-02).
- Every invariant that must hold under concurrency gets a race (BE-TEST-03). `app.inject` requests run concurrently on separate pool connections.
- Domain scenarios from `invariants.md` are the minimum: each listed case is one assertion.

## Coverage

`npx vitest run --coverage` must give at least the stack threshold for every file you changed (BE-TEST-04). Cover error branches through the API, not by calling private helpers.
