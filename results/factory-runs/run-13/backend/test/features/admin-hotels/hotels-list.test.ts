// B-09 AC-6: GET /admin/hotels — the hotels by name, then by id, in pages with the total.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { readProblemFields, testApp } from '../../support/app.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { getAdminList, saveNewHotel } from '../../support/hotels.ts';
import { createAdminHeaders, uploadPhoto } from '../../support/photos.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Admin = { authorization: string };
interface HotelRow {
  id: string;
  name: string;
  city: string;
  country: string;
  stars: number;
  roomsCount: number;
  photo?: { id: string };
}
interface HotelPage {
  items: HotelRow[];
  total: number;
  page: number;
  size: number;
}

const listHotels = (app: App, admin: Admin, query: Record<string, string | number>) =>
  getAdminList(app, admin, { url: '/admin/hotels', query });

describe('the list of hotels', () => {
  it('B-09 AC-6: hotels come by name, then by id, in pages that carry the total', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const city = `QA City ${randomUUID()}`;
    const createNamedHotel = (name: string) =>
      saveNewHotel(app, admin, { name: `QA ${name}`, city });
    const charlie = await createNamedHotel('Charlie');
    const alpha = await createNamedHotel('Alpha');
    const twinA = await createNamedHotel('Bravo');
    const twinB = await createNamedHotel('Bravo');
    const [firstTwin, secondTwin] = [twinA, twinB].sort((left, right) =>
      left.id.localeCompare(right.id)
    );
    // A deleted hotel is in no list.
    const deleted = await insertHotel(db, {
      city,
      name: 'QA Aardvark',
      deleted_at: new Date('2027-01-01T00:00:00Z'),
    });

    const first = await listHotels(app, admin, { query: city, size: 2 });
    const second = await listHotels(app, admin, { query: city, size: 2, page: 1 });
    const beyond = await listHotels(app, admin, { query: city, size: 2, page: 2 });

    expect(first.statusCode).toBe(200);
    expect(first.json<HotelPage>()).toMatchObject({ total: 4, page: 0, size: 2 });
    expect(first.json<HotelPage>().items.map(item => item.id)).toEqual([alpha.id, firstTwin?.id]);
    expect(second.json<HotelPage>().items.map(item => item.id)).toEqual([
      secondTwin?.id,
      charlie.id,
    ]);
    expect(beyond.json<HotelPage>()).toMatchObject({ items: [], total: 4, page: 2, size: 2 });
    expect(first.json<HotelPage>().items.map(item => item.id)).not.toContain(deleted.id);
  });

  it('B-09 AC-6: a row has the hotel, how many rooms it has that are not deleted, and its first photo', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const cover = await uploadPhoto(app, admin);
    const other = await uploadPhoto(app, admin);
    const hotel = await saveNewHotel(app, admin, { stars: 5, photoIds: [cover.id, other.id] });
    await insertRoom(db, hotel.id);
    await insertRoom(db, hotel.id);
    await insertRoom(db, hotel.id, { deleted_at: new Date('2027-01-01T00:00:00Z') });
    const bare = await saveNewHotel(app, admin, { city: hotel.city });

    const rows = (await listHotels(app, admin, { query: hotel.city })).json<HotelPage>().items;

    const row = rows.find(item => item.id === hotel.id);
    expect(row).toEqual({
      id: hotel.id,
      name: hotel.name,
      city: hotel.city,
      country: hotel.country,
      stars: 5,
      roomsCount: 2,
      photo: cover,
    });
    expect(rows.find(item => item.id === bare.id)).toEqual(
      expect.objectContaining({ roomsCount: 0 })
    );
    expect(rows.find(item => item.id === bare.id)).not.toHaveProperty('photo');
  });

  it('B-09 AC-6: the search matches a part of the name or of the city in any case, and not the characters of a pattern', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const token = randomUUID().replaceAll('-', '');
    const byName = await saveNewHotel(app, admin, { name: `QA Name ${token}` });
    const byCity = await saveNewHotel(app, admin, { city: `Town ${token}` });

    const found = await listHotels(app, admin, { query: `  ${token.toUpperCase()}  ` });
    const pattern = await listHotels(app, admin, { query: `${token}%` });
    const none = await listHotels(app, admin, { query: `${token}_` });

    expect(
      found
        .json<HotelPage>()
        .items.map(item => item.id)
        .sort()
    ).toEqual([byName.id, byCity.id].sort());
    expect(pattern.json<HotelPage>().total).toBe(0);
    expect(none.json<HotelPage>().total).toBe(0);
  });

  it('B-09 AC-6: a list without page and size is the first page of the largest size', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    await saveNewHotel(app, admin);

    const page = (await listHotels(app, admin, {})).json<HotelPage>();

    expect(page).toMatchObject({ page: 0, size: 100 });
    expect(page.total).toBeGreaterThanOrEqual(1);
  });

  it('B-09 AC-6: a page or a size the contract does not allow, or a parameter it does not have, is 422 at its field', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const cases: [string, string | number][] = [
      ['size', 0],
      ['size', 101],
      ['page', -1],
      ['page', 1_000_001],
      ['sort', 'name'],
    ];

    for (const [field, value] of cases) {
      const response = await listHotels(app, admin, { [field]: value });
      expect([field, response.statusCode, readProblemFields(response)]).toEqual([
        field,
        422,
        [field],
      ]);
    }
  });
});
