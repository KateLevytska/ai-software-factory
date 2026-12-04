import { AccountStatus, generateUnknownId } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelSave,
  countHotelsNamed,
  createHotel,
  createReceptionist,
  readHotel,
  readHotelsPerReceptionist,
  readSavedHotel,
  readServedHotelIds,
  sendHotelCreate,
  sendHotelUpdate,
} from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const INACTIVE_STATUSES = [AccountStatus.Invited, AccountStatus.Blocked, AccountStatus.Archived];

test('B-09 AC-4: a hotel without a receptionist is saved @BKG-STAFF-001', async ({ api, desk }) => {
  const response = await sendHotelCreate(api, desk.token, buildHotelSave({ receptionistIds: [] }));

  expect(response.status()).toBe(HttpStatus.Created);
  const hotel = await readSavedHotel(response, desk.hotels);
  expect(hotel.receptionists).toEqual([]);
  expect((await readHotel(api, desk.token, hotel.id)).receptionists).toEqual([]);
});

test('B-09 AC-4: an active receptionist is assigned and the hotel names them @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const receptionist = await createReceptionist(api, desk);

  const response = await sendHotelCreate(
    api,
    desk.token,
    buildHotelSave({ receptionistIds: [receptionist.id] })
  );

  expect(response.status()).toBe(HttpStatus.Created);
  const hotel = await readSavedHotel(response, desk.hotels);
  expect(hotel.receptionists.map(item => item.id)).toEqual([receptionist.id]);
  expect(hotel.receptionists[0]?.email).toBe(receptionist.email);
  expect(await readServedHotelIds(api, desk, receptionist.email)).toEqual([hotel.id]);
});

for (const status of INACTIVE_STATUSES)
  test(`B-09 AC-4: a ${status} receptionist is answered 422 at receptionistIds and nothing is saved @BKG-STAFF-001`, async ({
    api,
    desk,
  }) => {
    const receptionist = await createReceptionist(api, desk, { status });
    const data = buildHotelSave({ receptionistIds: [receptionist.id] });

    const response = await sendHotelCreate(api, desk.token, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('receptionistIds');
    expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
  });

test('B-09 AC-4: an unknown receptionist is answered 422 at receptionistIds @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const response = await sendHotelCreate(
    api,
    desk.token,
    buildHotelSave({ receptionistIds: [generateUnknownId()] })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('receptionistIds');
});

test('B-09 AC-4: a change to a blocked receptionist is answered 422 and the hotel keeps its own @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const blocked = await createReceptionist(api, desk, { status: AccountStatus.Blocked });

  const response = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: hotel.id },
    buildHotelSave({ name: hotel.name, receptionistIds: [blocked.id] })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('receptionistIds');
  expect((await readHotel(api, desk.token, hotel.id)).receptionists).toEqual([]);
});

test('B-09 AC-4: a receptionist already at the limit is answered 422 at receptionistIds for one more hotel @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const receptionist = await createReceptionist(api, desk);
  const served: string[] = [];
  for (let count = 0; count < readHotelsPerReceptionist(); count += 1)
    served.push((await createHotel(api, desk, { receptionistIds: [receptionist.id] })).id);
  const data = buildHotelSave({ receptionistIds: [receptionist.id] });

  const response = await sendHotelCreate(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(listProblemFields(problem)).toEqual(['receptionistIds']);
  expect(await readServedHotelIds(api, desk, receptionist.email)).toEqual(served);
});

test('B-09 AC-4: saving a hotel again keeps its receptionist within the limit @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const receptionist = await createReceptionist(api, desk);
  const hotel = await createHotel(api, desk, { receptionistIds: [receptionist.id] });

  const response = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: hotel.id },
    buildHotelSave({ name: hotel.name, city: 'Kyiv', receptionistIds: [receptionist.id] })
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readHotel(api, desk.token, hotel.id)).city).toBe('Kyiv');
  expect(await readServedHotelIds(api, desk, receptionist.email)).toEqual([hotel.id]);
});

test('B-09 AC-4: a receptionist dropped from a hotel can serve another @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const receptionist = await createReceptionist(api, desk);
  const first = await createHotel(api, desk, { receptionistIds: [receptionist.id] });
  const release = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: first.id },
    buildHotelSave({ name: first.name, receptionistIds: [] })
  );
  expect(release.status()).toBe(HttpStatus.Ok);

  const second = await createHotel(api, desk, { receptionistIds: [receptionist.id] });

  expect(await readServedHotelIds(api, desk, receptionist.email)).toEqual([second.id]);
});

test('B-09 AC-4: two concurrent saves for the last hotel a receptionist may serve - exactly one is saved @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  test.setTimeout(30_000);
  const receptionist = await createReceptionist(api, desk);
  for (let count = 1; count < readHotelsPerReceptionist(); count += 1)
    await createHotel(api, desk, { receptionistIds: [receptionist.id] });
  const bodies = [buildHotelSave(), buildHotelSave()].map(data => ({
    ...data,
    receptionistIds: [receptionist.id],
  }));

  const responses = await Promise.all(bodies.map(data => sendHotelCreate(api, desk.token, data)));

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Unprocessable,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Unprocessable));
  const saved = responses.find(response => hasStatus(response, HttpStatus.Created));
  expect(listProblemFields(await readProblem(refused!))).toContain('receptionistIds');
  await readSavedHotel(saved!, desk.hotels);
  expect(await readServedHotelIds(api, desk, receptionist.email)).toHaveLength(
    readHotelsPerReceptionist()
  );
});
