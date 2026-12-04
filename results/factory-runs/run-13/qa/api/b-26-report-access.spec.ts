import { AccountRole } from '../support/accounts.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/rooms.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';
import {
  buildReportPeriod,
  createDayStay,
  deleteHotel,
  readHotelRow,
  readHotelsReport,
  REPORT_KINDS,
  sendHotelsReport,
  sendReport,
} from '../support/reports.ts';

const REPORT_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Receptionist];
const ENDED_STAY_DAY = -8;
const ENDED_NIGHTS = 3;
const ACCESS_ZONE = 'Europe/Berlin';

/** A well-formed period of today; a refused caller never gets as far as reading it. */
const readTodayPeriod = (): { from: string; to: string } => buildReportPeriod(ACCESS_ZONE, 0, 0);

for (const kind of REPORT_KINDS) {
  for (const row of NO_SESSION_ROWS) {
    test(`B-26 AC-6: GET /admin/reports/${kind} with ${row.name} is 401 @BKG-AUTH-001`, async ({
      api,
      made,
    }) => {
      const response = await sendReport(
        api,
        { token: await row.buildToken(api, made), kind },
        readTodayPeriod()
      );

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    });
  }

  for (const role of REPORT_FORBIDDEN_ROLES) {
    test(`B-26 AC-6: GET /admin/reports/${kind} as a ${role} is 403 @BKG-AUTH-001`, async ({
      api,
      made,
    }) => {
      const caller = await createSignedInUser(api, made, role);

      const response = await sendReport(api, { token: caller.token, kind }, readTodayPeriod());

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
    });
  }

  test(`B-26 AC-6: the web client may send GET /admin/reports/${kind} with its session`, async ({
    api,
  }) => {
    const response = await sendPreflight(api, `admin/reports/${kind}`, 'GET');

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, 'GET');
  });
}

test('B-26 AC-6: a deleted hotel with a booking in the period keeps its row and its name @BKG-RPT-001', async ({
  api,
  admin,
  made,
}) => {
  const bookable = await createBookableRoom(admin, made);
  await createDayStay(api, bookable, {
    fromToday: ENDED_STAY_DAY,
    nights: ENDED_NIGHTS,
    status: StoredStatus.Confirmed,
  });
  await deleteHotel(admin, bookable.hotel.id);

  const response = await sendHotelsReport(
    admin,
    buildReportPeriod(bookable.hotel.timeZone, ENDED_STAY_DAY - 1, 0)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(readHotelRow(await readHotelsReport(response), bookable.hotel.id)).toMatchObject({
    name: bookable.hotel.name,
    bookingsCreated: 1,
    nights: ENDED_NIGHTS,
  });
});
