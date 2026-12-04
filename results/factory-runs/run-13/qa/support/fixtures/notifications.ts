import { createDesksOfOneHotel, type NotifiedDesk } from '../notifications.ts';
import { test as base } from './bookings.ts';

const RECEPTIONISTS_OF_A_HOTEL = 2;

/**
 * `hotelDesks`: a hotel with one room and two receptionists who serve it (the first is `hotelDesks[0]`);
 * `strangerDesk`: a receptionist of another hotel, who must never be told of the first hotel's bookings.
 * Both are removed with the test's data (QA-DATA-07).
 */
export const test = base.extend<{ hotelDesks: NotifiedDesk[]; strangerDesk: NotifiedDesk }>({
  hotelDesks: async ({ admin, made }, use) => {
    await use(await createDesksOfOneHotel(admin, made, RECEPTIONISTS_OF_A_HOTEL));
  },
  strangerDesk: async ({ admin, made }, use) => {
    const [desk] = await createDesksOfOneHotel(admin, made, 1);
    await use(desk!);
  },
});
