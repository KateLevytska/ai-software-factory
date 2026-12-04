// Verifies B-01: GET /room-offers.
import { expect, test } from '../support/fixtures.ts';
import { RuleId } from '../support/rule-id.ts';
import { buildStay, getToday } from '../support/dates.ts';

const listOfferIds = async (response: { json(): Promise<unknown> }): Promise<string[]> =>
  ((await response.json()) as { roomId: string }[]).map(offer => offer.roomId);

test('B-01 AC-1: lists a free room only when it takes the whole party @BKG-INV-002', async ({
  api,
  freeRoom,
}) => {
  const { checkIn, checkOut } = buildStay({ fromToday: 200, nights: 2 });

  const forTwo = await api.get('room-offers', { params: { checkIn, checkOut, guests: 2 } });
  const forThree = await api.get('room-offers', { params: { checkIn, checkOut, guests: 3 } });

  expect(forTwo.status()).toBe(200);
  expect(await listOfferIds(forTwo)).toContain(freeRoom.roomId);
  expect(forThree.status()).toBe(200);
  expect(await listOfferIds(forThree)).not.toContain(freeRoom.roomId);
});

test('B-01 AC-1: hides a room with an active booking overlapping the stay @BKG-INV-001', async ({
  api,
  customer,
  freeRoom,
}) => {
  const booked = buildStay({ fromToday: 210, nights: 3 });
  const created = await api.post('bookings', {
    headers: customer.headers,
    data: { roomId: freeRoom.roomId, guests: 2, ...booked },
  });
  expect(created.status()).toBe(201);

  const overlapping = await api.get('room-offers', {
    params: { ...buildStay({ fromToday: 212, nights: 2 }), guests: 2 },
  });
  const touching = await api.get('room-offers', {
    params: {
      checkIn: booked.checkOut,
      checkOut: buildStay({ fromToday: 215, nights: 1 }).checkOut,
      guests: 2,
    },
  });

  expect(overlapping.status()).toBe(200);
  expect(await listOfferIds(overlapping)).not.toContain(freeRoom.roomId);
  expect(touching.status()).toBe(200);
  expect(await listOfferIds(touching)).toContain(freeRoom.roomId);
});

test('B-01 AC-2: an invalid stay is rejected with 422 and the rule @BKG-INV-003', async ({
  api,
}) => {
  const { checkIn } = buildStay({ fromToday: 30, nights: 1 });

  const response = await api.get('room-offers', {
    params: { checkIn, checkOut: checkIn, guests: 2 },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({ status: 422, rule: RuleId.BkgInv003 });
});

test(
  "B-01 AC-2: today is the hotel's date: today is bookable, yesterday is not",
  { tag: '@BKG-INV-004' },
  async ({ api }) => {
    const fromToday = await api.get('room-offers', {
      params: { ...buildStay({ fromToday: 0, nights: 1 }), guests: 1 },
    });
    const fromYesterday = await api.get('room-offers', {
      params: { ...buildStay({ fromToday: -1, nights: 2 }), guests: 1 },
    });

    expect(fromToday.status(), `today in the hotel zone is ${getToday()}`).toBe(200);
    expect(fromYesterday.status()).toBe(422);
    expect(await fromYesterday.json()).toMatchObject({ rule: RuleId.BkgInv003 });
  }
);
