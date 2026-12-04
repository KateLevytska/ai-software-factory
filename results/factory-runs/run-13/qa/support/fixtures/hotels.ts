import { AccountRole, createTestUser, readSession } from '../accounts.ts';
import { test as base } from '../fixtures.ts';
import { hasStatus, HttpStatus } from '../http.ts';
import type { HotelDesk, HotelsMade } from '../hotels.ts';

/**
 * `desk`: a new admin (test support) who saves hotels, with the `made` of the test and the hotels
 * and map links the test makes. Its teardown removes the hotels and links for good, whatever the
 * test did (QA-DATA-07); it depends on `made`, so it runs before the users and photos go.
 */
export const test = base.extend<{ desk: HotelDesk }>({
  desk: async ({ api, made }, use) => {
    const admin = await createTestUser(api, made, { role: AccountRole.Admin });
    const hotels: HotelsMade = { hotelIds: [], mapLinks: [] };
    await use({ token: readSession(admin).accessToken, made, hotels });
    const response = await api.post('test/cleanup', { data: hotels });
    if (!hasStatus(response, HttpStatus.Ok))
      throw new Error(`POST /test/cleanup of hotels answered ${response.status()}`);
  },
});
