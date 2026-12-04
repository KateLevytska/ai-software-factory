// A QA root with one or more violations of every auto rule checked by run.mjs,
// modelled on the smells of the reference suite. EXPECTED lists, per rule, a file
// that must be reported; run.test.mjs asserts all of them.
export const BAD = {
  'support/valid-email.ts': `export const VALID_EMAIL = 'qa-valid@example.test';
`,
  'api/valid-email.spec.ts': `// QA-CQ-14: a constant support/ already exports, defined again (run-12: QA-CQ-03 ×25)
import { test } from '@playwright/test';

const VALID_EMAIL = 'qa-valid@example.test';

test('B-04 AC-1: a valid e-mail is accepted', async () => {
  void VALID_EMAIL;
});
`,
  'api/hotel-setup.spec.ts': `// QA-CQ-13: the request makeHotel (support/hotel-data.ts) makes, written out (run-11: QA-CQ-03 ×14)
import { test } from '@playwright/test';

test('B-04 AC-1: a hotel is listed', async ({ request }) => {
  await request.post('test/hotels', { data: { name: 'QA hotel' } });
});
`,
  'support/stays.ts': `// QA-STRUCT-04 (run-3 review, case 71)
import { buildBooking } from './bookings.ts';

export const buildStay = (): string => buildBooking().slice(0, 1);

export class StayCounter {
  count = 0;
}
`,
  'support/bookings.ts': `import { buildStay } from './stays.ts';

export const buildBooking = (): string => typeof buildStay;
`,
  'support/roles.ts': `// QA-CQ-02: a closed set of identifiers as an object (run-3, cases 49–53)
export const ROLES = {
  customer: 'CUSTOMER',
  admin: 'ADMIN',
} as const;
`,
  'api/config.ts': `export const BASE_URL = 'https://rtnvlsjxfg.execute-api.eu-west-2.amazonaws.com/dev';
export const TEST_USER_PASSWORD = 'Test1234!';
`,
  'api/bookings.spec.ts': `import { test, expect } from '@playwright/test';
import { Pool } from 'pg';
import { bookRoom } from '../../backend/src/features/bookings/service.ts';

test('create reservation success (ID: 96)', async ({ request }) => {
  const response = await request.post('bookings/client', { data: { date: '2025-10-30' } });
  expect((await response.json()).ok).toBe(true);
});

test.skip('B-02 AC-1: books a room', async ({ request }) => {
  const at = new Date();
  expect((await request.get('bookings')).status()).toBe(200);
});
`,
  'e2e/helpers.ts': 'export const wait = 1;\n',
  'support/users.ts': '// QA-CQ-06 (run-3, case 68)\nexport function customerOf(email: string): { email: string } {\n  return { email };\n}\n',
  'e2e/booking.spec.ts': `import { test, expect } from '@playwright/test';

test.only('books a table', async ({ page }) => {
  await page.goto('http://localhost:4200/book');
  await page.locator('.book-btn:nth-child(2)').click();
  await page.waitForTimeout(3000);
  expect(await page.getByText('Booked').isVisible()).toBe(true);
});
`,
  'support/smoke.spec.ts': "import { test } from '@playwright/test';\n\ntest('A-01 AC-1: support is not a place for specs', async () => {});\n",
  'api/overlap.spec.ts': `// QA-CQ-10: the same test body twice
test('B-06 AC-5: an overlapping stay gets 409', async ({ api, admin, stockedHotel, customer }) => {
  const room = await createDoubleRoom(api, admin.token, stockedHotel.id);
  const bookings = bindBookings(api, room.id, customer.user.id);
  await bookings.create(buildStay(stockedHotel.today, BASE_START, BASE_NIGHTS), 2);
  const response = await bookings.post(buildStay(stockedHotel.today, 1, 3), 2);
  expect(response.status(), await response.text()).toBe(409);
  expect((await readProblem(response)).rule).toBe('BKG-INV-001');
});

test('B-06 AC-5: a stay under way gets 409', async ({ api, admin, stockedHotel, customer }) => {
  const room = await createDoubleRoom(api, admin.token, stockedHotel.id);
  const bookings = bindBookings(api, room.id, customer.user.id);
  await bookings.create(buildStay(stockedHotel.today, BASE_START, BASE_NIGHTS), 2);
  const response = await bookings.post(buildStay(stockedHotel.today, 1, 3), 2);
  expect(response.status(), await response.text()).toBe(409);
  expect((await readProblem(response)).rule).toBe('BKG-INV-001');
});
`,
  'support/hotels.ts': '// QA-CQ-11\nexport const createHotel = async (): Promise<void> => undefined;\n',
  'support/rooms.ts': 'export const createHotel = async (): Promise<void> => undefined;\n',
  'e2e/clock.spec.ts': "// QA-DATA-04\nawait page.request.put('/test/clock', { data: { now } });\n",
  'support/hotel-data.ts': "// QA-DATA-07: test data no teardown deletes (run-6: 2.2 GB left behind)\nimport type { APIRequestContext } from '@playwright/test';\n\nexport const makeHotel = (api: APIRequestContext): Promise<unknown> => api.post('test/hotels', { data: { name: 'QA hotel' } });\n",
  'support/wait.ts': "// QA-DATA-05\nimport { setTimeout as pause } from 'node:timers/promises';\n\nexport const waitBriefly = (): Promise<void> => pause(10);\n",
  'api/emails.spec.ts': `// QA-DATA-06, QA-API-04
const STAY = buildStay(1, 2);

test('B-04 AC-2: a new e-mail is refused', async ({ api }) => {
  const response = await api.patch('customers/1', { data: { email: 'changed@qa.example.com' } });
  expect(response.status()).toBe(422);
});

test('B-04 AC-3: an e-mail is added', async ({ api }) => {
  const response = await api.post('customers/1/emails', { data: { email: 'second@qa.example.com' } });
  expect(response.status()).toBe(201);
});
`,
  'api/races.spec.ts': `// QA-API-04 (run-8): the race asserted by its statuses alone; QA-CQ-12: a rule id by hand
test('B-02 AC-2: one of two parallel bookings wins', async ({ api }) => {
  const responses = await Promise.all([api.post('bookings'), api.post('bookings')]);
  expect(responses.map(response => response.status()).sort()).toEqual([201, 409]);
});

export const OVERLAP = 'BKG-INV-001';
`,
};

/** rule → a file (QA-root-relative) where it must fire. */
export const EXPECTED = {
  'QA-CQ-14': 'api/valid-email.spec.ts',
  'QA-CQ-13': 'api/hotel-setup.spec.ts',
  'QA-CQ-12': 'api/races.spec.ts',
  'QA-DATA-07': 'support/hotel-data.ts',
  'QA-CQ-02': 'support/roles.ts',
  'QA-CQ-06': 'support/users.ts',
  'QA-STRUCT-01': 'api/config.ts',
  'QA-STRUCT-04': 'support/bookings.ts',
  'QA-CQ-08': 'support/stays.ts',
  'QA-CQ-09': 'support/users.ts',
  'QA-STRUCT-02': 'e2e/booking.spec.ts',
  'QA-BOX-01': 'api/bookings.spec.ts',
  'QA-BOX-02': 'api/bookings.spec.ts',
  'QA-BOX-03': 'api/config.ts',
  'QA-TRACE-01': 'api/bookings.spec.ts',
  'QA-DATA-01': 'e2e/booking.spec.ts',
  'QA-DATA-03': 'api/bookings.spec.ts',
  'QA-DATA-04': 'e2e/clock.spec.ts',
  'QA-UI-01': 'e2e/booking.spec.ts',
  'QA-UI-02': 'e2e/booking.spec.ts',
  'QA-API-01': 'api/bookings.spec.ts',
  'QA-CQ-10': 'api/overlap.spec.ts',
  'QA-CQ-11': 'support/rooms.ts',
  'QA-DATA-05': 'support/wait.ts',
  'QA-DATA-06': 'api/emails.spec.ts',
  'QA-API-04': 'api/races.spec.ts',
};
