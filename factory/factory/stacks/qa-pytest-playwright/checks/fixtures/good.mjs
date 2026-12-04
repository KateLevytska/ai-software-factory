// A QA root that follows every auto rule; run.test.mjs expects no findings.
// Kept as one module (not a folder tree) so the fixture stays shallow and portable.
export const GOOD = {
  'api/conftest.py': `import os
import secrets
import uuid

import httpx
import pytest


@pytest.fixture
async def client():
    async with httpx.AsyncClient(base_url=os.environ["API_URL"]) as c:
        yield c


@pytest.fixture
async def customer_token(client):
    email = f"qa-{uuid.uuid4().hex}@example.test"
    secret = secrets.token_urlsafe(16)
    await client.post("/auth/sign-up", json={"email": email, "secret": secret})
    response = await client.post("/auth/sign-in", json={"email": email, "secret": secret})
    return response.json()["accessToken"]
`,
  'api/_dates.py': `from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo


def stay(zone: str, days_from_today: int, nights: int) -> tuple[date, date]:
    today = datetime.now(ZoneInfo(zone)).date()
    start = today + timedelta(days=days_from_today)
    return start, start + timedelta(days=nights)
`,
  'api/bookings/test_create_booking.py': `import asyncio

import pytest

from api._dates import stay


@pytest.mark.rule("BKG-INV-001")
async def test_b02_ac2_parallel_requests_book_once(client, customer_token, room):
    check_in, check_out = stay("Europe/Kyiv", 40, 2)
    body = {"roomId": room, "checkIn": str(check_in), "checkOut": str(check_out), "guests": 2}
    headers = {"Authorization": f"Bearer {customer_token}"}
    responses = await asyncio.gather(*(client.post("/bookings", json=body, headers=headers) for _ in range(2)))
    assert sorted(r.status_code for r in responses) == [201, 409]
    await asyncio.sleep(0)


@pytest.mark.skip(reason="D-3: cancellation endpoint returns 500, reported to B-04")
async def test_b04_ac1_cancel_releases_the_period(client):
    response = await client.get("/health")
    assert response.status_code == 200
`,
  'e2e/app.fixtures.ts': `import { test as base } from '@playwright/test';

export const test = base.extend<{ signedIn: void }>({
  signedIn: async ({ page }, use) => {
    await page.goto('/sign-in');
    await use();
  },
});
`,
  'e2e/stay-search.page.ts': `import type { Page } from '@playwright/test';

export class StaySearchPage {
  constructor(private readonly page: Page) {}

  checkIn = () => this.page.getByLabel('Check-in');
  search = () => this.page.getByRole('button', { name: 'Search' });
}
`,
  'e2e/stay-search.spec.ts': `import { expect } from '@playwright/test';
import { test } from './app.fixtures';
import { StaySearchPage } from './stay-search.page';

test('F-02 AC-2: an invalid stay is explained and never searched', { tag: '@BKG-INV-003' }, async ({ page }) => {
  const search = new StaySearchPage(page);
  await page.goto('/');
  await search.search().click();
  await expect(page.getByText('Choose a check-in date.')).toBeVisible();
});
`,
};
