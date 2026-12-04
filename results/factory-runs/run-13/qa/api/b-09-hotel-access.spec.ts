import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelSave,
  countHotelsNamed,
  createHotel,
  readHotel,
  sendHotelCreate,
  sendHotelList,
  sendHotelRead,
  sendHotelUpdate,
  sendReceptionistList,
} from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser } from '../support/profile.ts';

interface Attempt {
  token: string | undefined;
  hotelId: string;
  data: object;
}

const OPERATIONS: {
  name: string;
  send: (api: APIRequestContext, attempt: Attempt) => Promise<APIResponse>;
}[] = [
  { name: 'GET /admin/hotels', send: (api, { token }) => sendHotelList(api, token) },
  {
    name: 'POST /admin/hotels',
    send: (api, { token, data }) => sendHotelCreate(api, token, data),
  },
  {
    name: 'GET /admin/hotels/{id}',
    send: (api, { token, hotelId }) => sendHotelRead(api, token, hotelId),
  },
  {
    name: 'PUT /admin/hotels/{id}',
    send: (api, { token, hotelId, data }) => sendHotelUpdate(api, { token, hotelId }, data),
  },
  { name: 'GET /admin/receptionists', send: (api, { token }) => sendReceptionistList(api, token) },
];

const REFUSED_CALLERS: { who: string; role?: AccountRole; status: HttpStatus }[] = [
  { who: 'without a session', status: HttpStatus.Unauthorized },
  { who: 'as a customer', role: AccountRole.Customer, status: HttpStatus.Forbidden },
  { who: 'as a receptionist', role: AccountRole.Receptionist, status: HttpStatus.Forbidden },
];

for (const operation of OPERATIONS)
  for (const caller of REFUSED_CALLERS)
    test(`B-09 AC-7: ${operation.name} ${caller.who} is answered ${caller.status} and changes nothing @BKG-AUTH-001`, async ({
      api,
      desk,
    }) => {
      const hotel = await createHotel(api, desk);
      const data = buildHotelSave({ city: 'Refused' });
      const token = caller.role
        ? (await createSignedInUser(api, desk.made, caller.role)).token
        : undefined;

      const response = await operation.send(api, { token, hotelId: hotel.id, data });

      expect(response.status()).toBe(caller.status);
      expect((await readProblem(response)).status).toBe(caller.status);
      expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
      expect(await readHotel(api, desk.token, hotel.id)).toEqual(hotel);
    });
