// B-12 AC-7: GET /destinations — the cities, then the hotels, by name, of hotels that can be booked.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { DestinationPage } from '../../../src/features/hotels/schemas.ts';
import { readProblemFields, testApp } from '../../support/app.ts';
import { getDestinations } from '../../support/catalog.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';

type App = Awaited<ReturnType<typeof testApp>>;

const NOW = new Date('2027-03-01T12:00:00Z');

/** The destinations whose name holds the text, as the page answers. */
async function readDestinations(app: App, query: Record<string, string>): Promise<DestinationPage> {
  const response = await getDestinations(app, query);
  expect(response.statusCode).toBe(200);
  return response.json<DestinationPage>();
}

/** A hotel that can be booked: it has a room. */
async function insertBookableHotel(
  db: ReturnType<typeof openTestDb>,
  values: { name: string; city: string }
) {
  const hotel = await insertHotel(db, values);
  await insertRoom(db, hotel.id);
  return hotel;
}

describe('the destinations', () => {
  it('B-12 AC-7: the cities come first, then the hotels, each by name, without a session @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const token = randomUUID();
    const odesa = await insertBookableHotel(db, { name: `${token} Zeta`, city: `${token} Odesa` });
    const kyiv = await insertBookableHotel(db, { name: `${token} Alfa`, city: `${token} Kyiv` });
    const kyivSecond = await insertBookableHotel(db, {
      name: `${token} Beta`,
      city: `${token} Kyiv`,
    });

    const page = await readDestinations(app, { query: token });

    expect(page.total).toBe(5);
    expect(page.items).toEqual([
      { kind: 'CITY', name: `${token} Kyiv`, city: `${token} Kyiv` },
      { kind: 'CITY', name: `${token} Odesa`, city: `${token} Odesa` },
      { kind: 'HOTEL', name: `${token} Alfa`, city: `${token} Kyiv`, hotelId: kyiv.id },
      { kind: 'HOTEL', name: `${token} Beta`, city: `${token} Kyiv`, hotelId: kyivSecond.id },
      { kind: 'HOTEL', name: `${token} Zeta`, city: `${token} Odesa`, hotelId: odesa.id },
    ]);
  });

  it('B-12 AC-7: a hotel without a room, one with a deleted room and a deleted hotel are not offered, nor is a city of such hotels @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const token = randomUUID();
    await insertHotel(db, { name: `${token} no rooms`, city: `${token} Emptyville` });
    const roomDeleted = await insertHotel(db, {
      name: `${token} deleted room`,
      city: `${token} Gone`,
    });
    await insertRoom(db, roomDeleted.id, { deleted_at: NOW });
    const deleted = await insertHotel(db, {
      name: `${token} deleted`,
      city: `${token} Removed`,
      deleted_at: NOW,
    });
    await insertRoom(db, deleted.id);
    const bookable = await insertBookableHotel(db, {
      name: `${token} open`,
      city: `${token} Open city`,
    });

    const page = await readDestinations(app, { query: token });

    expect(page.items.map(item => item.name)).toEqual([`${token} Open city`, `${token} open`]);
    expect(page.items[1]?.hotelId).toBe(bookable.id);
  });

  it('B-12 AC-7: the destinations are paged and the text is a part of a name, not a pattern @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const token = randomUUID();
    for (const name of ['A', 'B', 'C']) {
      await insertBookableHotel(db, { name: `${token} ${name}`, city: `${token} City` });
    }

    const first = await readDestinations(app, { query: token, size: '2' });
    const second = await readDestinations(app, { query: token, size: '2', page: '1' });
    const wildcard = await readDestinations(app, { query: `${token}%` });
    const lowerCase = await readDestinations(app, { query: token.toUpperCase() });

    expect(first).toMatchObject({ total: 4, page: 0, size: 2 });
    expect(first.items.map(item => item.name)).toEqual([`${token} City`, `${token} A`]);
    expect(second.items.map(item => item.name)).toEqual([`${token} B`, `${token} C`]);
    expect(wildcard.total).toBe(0);
    expect(lowerCase.total).toBe(4);
  });

  it('B-12 AC-7: a size outside the limits and an unknown parameter are a 422 naming it @BKG-RES-002', async () => {
    const app = await testApp();

    const size = await getDestinations(app, { size: '101' });
    const unknown = await getDestinations(app, { city: 'Lviv' });
    const unscoped = await readDestinations(app, {});

    expect(size.statusCode).toBe(422);
    expect(readProblemFields(size)).toEqual(['size']);
    expect(unknown.statusCode).toBe(422);
    expect(readProblemFields(unknown)).toEqual(['city']);
    expect(unscoped.size).toBe(100);
  });
});
