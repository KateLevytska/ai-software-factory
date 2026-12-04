import { generateUnknownId } from '../support/accounts.ts';
import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/rooms.ts';
import { createOwnedHotel } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { buildReportPeriod, REPORT_KINDS, sendReport } from '../support/reports.ts';

for (const kind of REPORT_KINDS) {
  test(`B-26 AC-4: the ${kind} report of a period that ends after today in the hotel's zone is 422 at the field to @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const hotel = await createOwnedHotel(admin, made, { timeZone: WESTERN_ZONE });

    const response = await sendReport(
      api,
      { token: admin.token, kind },
      { ...buildReportPeriod(WESTERN_ZONE, 0, 1), hotelId: hotel.id }
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('to');
  });

  test(`B-26 AC-4: the ${kind} report of a period that ends today in the hotel's zone is accepted @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const hotel = await createOwnedHotel(admin, made, { timeZone: EASTERN_ZONE });

    const response = await sendReport(
      api,
      { token: admin.token, kind },
      { ...buildReportPeriod(EASTERN_ZONE, 0, 0), hotelId: hotel.id }
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await response.json()).toMatchObject({ items: expect.any(Array) });
  });

  test(`B-26 AC-4: the ${kind} report for all hotels accepts today of a hotel's zone @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    await createOwnedHotel(admin, made, { timeZone: EASTERN_ZONE });

    const response = await sendReport(
      api,
      { token: admin.token, kind },
      buildReportPeriod(EASTERN_ZONE, 0, 0)
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await response.json()).toMatchObject({ items: expect.any(Array) });
  });

  test(`B-26 AC-4: the ${kind} report for all hotels of a period that ends after today of every zone is 422 at the field to @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    await createOwnedHotel(admin, made, { timeZone: EASTERN_ZONE });

    const response = await sendReport(
      api,
      { token: admin.token, kind },
      buildReportPeriod(EASTERN_ZONE, 0, 1)
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('to');
  });

  test(`B-26 AC-4: the ${kind} report of a period that ends before it starts is 422 at the field to`, async ({
    api,
    admin,
    made,
  }) => {
    const hotel = await createOwnedHotel(admin, made, { timeZone: EASTERN_ZONE });

    const response = await sendReport(
      api,
      { token: admin.token, kind },
      { ...buildReportPeriod(EASTERN_ZONE, -2, -3), hotelId: hotel.id }
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('to');
  });

  test(`B-26 AC-4: the ${kind} report of an unknown hotel is 404`, async ({ api, admin }) => {
    const response = await sendReport(
      api,
      { token: admin.token, kind },
      { ...buildReportPeriod(EASTERN_ZONE, 0, 0), hotelId: generateUnknownId() }
    );

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
  });
}
