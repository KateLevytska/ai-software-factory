import type { APIRequestContext } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  readSession,
  sendTestUserRequest,
  type TestUser,
} from './accounts.ts';
import { createHotel, type AdminHotel, type HotelDesk } from './hotels.ts';
import { hasStatus, HttpStatus } from './http.ts';

/** What a kept user is made with: its role, that it may sign in, and the hotels a receptionist serves. */
interface KeptUserBody {
  role: AccountRole;
  status: AccountStatus;
  hotelIds?: string[];
}

/**
 * A user that stays after the run: test support makes it like any test user (an e-mail of the test
 * domain, which the sweep removes later) but nothing registers it for the cleanup of a test. The
 * design review signs in as these users after the run that made them is over.
 */
async function createKeptUser(api: APIRequestContext, body: KeptUserBody): Promise<TestUser> {
  const response = await sendTestUserRequest(api, body);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /test/users answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as TestUser;
}

/**
 * A hotel for the receptionist to serve, added as an admin adds it. Its name carries the mark the
 * sweep reads ("QA "), and its ids go into lists nothing cleans up: the hotel stays with the user.
 */
async function createKeptHotel(api: APIRequestContext): Promise<AdminHotel> {
  const admin = readSession(
    await createKeptUser(api, { role: AccountRole.Admin, status: AccountStatus.Active })
  );
  const desk: HotelDesk = {
    token: admin.accessToken,
    made: { userIds: [], photoIds: [], hotelIds: [] },
    hotels: { hotelIds: [], mapLinks: [] },
  };
  return createHotel(api, desk);
}

/**
 * A user of the role with what the role's area needs, kept for the role sessions: a customer and
 * an admin need nothing more; a receptionist serves a hotel, or their area (`/reception`) is empty.
 */
export async function createKeptRoleUser(
  api: APIRequestContext,
  role: AccountRole
): Promise<TestUser> {
  const body: KeptUserBody = { role, status: AccountStatus.Active };
  if (role === AccountRole.Receptionist) body.hotelIds = [(await createKeptHotel(api)).id];
  return createKeptUser(api, body);
}
