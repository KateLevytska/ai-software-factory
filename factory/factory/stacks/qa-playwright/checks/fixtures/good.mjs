// A QA root that follows every auto rule; run.test.mjs expects no findings.
// Kept as one module (not a folder tree) so the fixture stays shallow and portable.
export const GOOD = {
  'support/dates.ts': `/** A stay starting \\\`fromToday\\\` days after today in the location zone. */
export function buildStay(options: { fromToday: number; nights: number; zone?: string }): { checkIn: string; checkOut: string } {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: options.zone ?? 'Europe/Kyiv' }).format(new Date());
  const start = new Date(\`\${today}T00:00:00Z\`);
  start.setUTCDate(start.getUTCDate() + options.fromToday);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + options.nights);
  return { checkIn: start.toISOString().slice(0, 10), checkOut: end.toISOString().slice(0, 10) };
}
`,
  'support/fixtures.ts': `import { test as base, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export const test = base.extend<{ customer: { token: string }; api: APIRequestContext }>({
  api: async ({ request }, use) => use(request),
  customer: async ({ request }, use) => {
    const response = await request.post('auth/guest-token', { data: { name: \`qa-\${randomUUID()}\` } });
    await use(await response.json());
  },
});
export { expect } from '@playwright/test';
`,
  'api/bookings.spec.ts': `import { expect, test } from '../support/fixtures.ts';
import { buildStay } from '../support/dates.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds @BKG-INV-001', async ({ api, customer }) => {
  const body = { roomId: 1, guests: 2, ...buildStay({ fromToday: 40, nights: 2 }) };
  const headers = { authorization: \`Bearer \${customer.token}\` };
  const responses = await Promise.all([api.post('bookings', { data: body, headers }), api.post('bookings', { data: body, headers })]);
  expect(responses.map(r => r.status()).sort()).toEqual([201, 409]);
  const refused = responses.find(r => r.status() === 409);
  expect((await refused?.json())?.rule).toBe(RuleId.BkgInv001);
});

`,
  'e2e/stay-search.page.ts': `import type { Page } from '@playwright/test';

export class StaySearchPage {
  constructor(page: Page) {
    this.page = page;
  }
  readonly page: Page;
  readonly checkIn = () => this.page.getByLabel('Check-in');
  readonly search = () => this.page.getByRole('button', { name: 'Search' });
}
`,
  'e2e/stay-search.spec.ts': `import { expect, test } from '../support/fixtures.ts';
import { StaySearchPage } from './stay-search.page.ts';

test('F-02 AC-2: an invalid stay is explained and never searched @BKG-INV-003', async ({ page }) => {
  const search = new StaySearchPage(page);
  await page.goto('/');
  await search.search().click();
  await expect(page.getByText('Choose a check-in date.')).toBeVisible();
});
`,
};
