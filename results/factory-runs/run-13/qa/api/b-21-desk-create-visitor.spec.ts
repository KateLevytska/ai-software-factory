import {
  buildDeskStay,
  buildVisitor,
  expectStayStillFree,
  listBlamedFields,
  sendGuestBooking,
  type Visitor,
} from '../support/desk-create.ts';
import { expectDeskBooking } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { INVALID_PHONES } from '../support/profile.ts';
import { INVALID_PERSON_NAMES, VALID_PERSON_NAMES } from '../support/registration.ts';

const PERSON_NAME_FIELDS = ['firstName', 'lastName'] as const;
const VISITOR_FIELDS = ['firstName', 'lastName', 'phone'] as const;

test('B-21 AC-2: a booking for a visitor is 201, CONFIRMED and has no owner @BKG-DESK-001 @BKG-LC-001', async ({
  api,
  frontDesk,
}) => {
  const visitor = buildVisitor();
  const stay = buildDeskStay(frontDesk);

  const response = await sendGuestBooking(api, frontDesk, { stay, visitor });

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const body = (await response.json()) as { id: string };
  expect(body).toMatchObject({
    status: 'CONFIRMED',
    ...stay,
    room: { id: frontDesk.room.id },
    guest: { kind: 'VISITOR', ...visitor },
  });
  const read = await expectDeskBooking(api, frontDesk.token, body.id);
  expect(read.guest).toEqual({ kind: 'VISITOR', ...visitor });
});

for (const field of PERSON_NAME_FIELDS) {
  for (const row of INVALID_PERSON_NAMES)
    test(`B-21 AC-2: a visitor's ${field} that ${row.name} is 422 naming ${field}`, async ({
      api,
      frontDesk,
    }) => {
      const stay = buildDeskStay(frontDesk);

      const refused = await sendGuestBooking(api, frontDesk, {
        stay,
        visitor: buildVisitor({ [field]: row.build() }),
      });

      expect(refused.status()).toBe(HttpStatus.Unprocessable);
      expect(listBlamedFields(await readProblem(refused))).toEqual(new Set([field]));
      await expectStayStillFree(api, frontDesk, stay);
    });

  for (const row of VALID_PERSON_NAMES)
    test(`B-21 AC-2: a visitor's ${field} of ${row.name} is accepted`, async ({
      api,
      frontDesk,
    }) => {
      const visitor = buildVisitor({ [field]: row.build() });

      const response = await sendGuestBooking(api, frontDesk, {
        stay: buildDeskStay(frontDesk),
        visitor,
      });

      expect(response.status(), await response.text()).toBe(HttpStatus.Created);
      expect(((await response.json()) as { guest: unknown }).guest).toMatchObject({
        [field]: visitor[field],
      });
    });
}

for (const row of INVALID_PHONES)
  test(`B-21 AC-2: a visitor with a ${row.name} is 422 naming phone`, async ({
    api,
    frontDesk,
  }) => {
    const stay = buildDeskStay(frontDesk);

    const refused = await sendGuestBooking(api, frontDesk, {
      stay,
      visitor: buildVisitor({ phone: row.phone }),
    });

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listBlamedFields(await readProblem(refused))).toEqual(new Set(['phone']));
    await expectStayStillFree(api, frontDesk, stay);
  });

for (const field of VISITOR_FIELDS)
  test(`B-21 AC-2: a visitor without ${field} is 422 naming ${field}`, async ({
    api,
    frontDesk,
  }) => {
    const visitor: Partial<Visitor> = buildVisitor();
    delete visitor[field];

    const refused = await sendGuestBooking(api, frontDesk, {
      stay: buildDeskStay(frontDesk),
      visitor: visitor as Visitor,
    });

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listBlamedFields(await readProblem(refused))).toEqual(new Set([field]));
  });
