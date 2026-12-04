// A QA root with one or more violations of every auto rule checked by run.mjs,
// modelled on the smells of the reference suite. EXPECTED lists, per rule, a file
// that must be reported; run.test.mjs asserts all of them.
export const BAD = {
  'api/config.py': `BASE_URL = "https://rtnvlsjxfg.execute-api.eu-west-2.amazonaws.com/dev"
TEST_USER_PASSWORD = "Test1234!"
`,
  'api/bookings/test_bookings.py': `import time
from datetime import datetime

import pytest
from sqlalchemy import create_engine

from app.features.bookings.service import BookingService


def test_create_reservation_success(api_client):
    """ID: 96 - Verify successful reservation creation"""
    response = api_client.post("/bookings/client", data={"date": "2025-10-30"})
    time.sleep(2)
    assert response.json()["ok"]


@pytest.mark.skip
def test_b02_ac1_books_a_room(api_client):
    date = datetime.now()
    assert api_client.get("/bookings").status_code == 200
`,
  'e2e/helpers.ts': 'export const wait = 1;\n',
  'e2e/booking.spec.ts': `import { test, expect } from '@playwright/test';
import { countNights } from '../../frontend/src/app/shared/helpers/countNights';

test.only('books a table', async ({ page }) => {
  await page.goto('http://localhost:4200/book');
  await page.locator('.book-btn:nth-child(2)').click();
  await page.waitForTimeout(3000);
  expect(await page.getByText('Booked').isVisible()).toBe(true);
});
`,
};

/** rule → a file (QA-root-relative) where it must fire. */
export const EXPECTED = {
  'QA-STRUCT-01': 'api/config.py',
  'QA-STRUCT-02': 'e2e/booking.spec.ts',
  'QA-BOX-01': 'api/bookings/test_bookings.py',
  'QA-BOX-02': 'api/bookings/test_bookings.py',
  'QA-BOX-03': 'api/config.py',
  'QA-TRACE-01': 'api/bookings/test_bookings.py',
  'QA-DATA-01': 'e2e/booking.spec.ts',
  'QA-DATA-03': 'api/bookings/test_bookings.py',
  'QA-UI-01': 'e2e/booking.spec.ts',
  'QA-UI-02': 'e2e/booking.spec.ts',
  'QA-API-01': 'api/bookings/test_bookings.py',
};
