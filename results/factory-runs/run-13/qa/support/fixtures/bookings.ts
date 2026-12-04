import { createBookableRoom, createCustomerWithPhone, type BookableRoom } from '../bookings.ts';
import type { SignedInCustomer } from '../profile.ts';
import { test as base } from './rooms.ts';

/**
 * `customer`: a customer with a phone in the account, so that booking needs nothing else;
 * `stayRoom`: a hotel (in `BOOKING_TIME_ZONE`) with one room for two guests, which the admin of the
 * test added. Both are removed with the test's data (QA-DATA-07).
 */
export const test = base.extend<{
  customer: SignedInCustomer & { phone: string };
  stayRoom: BookableRoom;
}>({
  customer: async ({ api, made }, use) => {
    await use(await createCustomerWithPhone(api, made));
  },
  stayRoom: async ({ admin, made }, use) => {
    await use(await createBookableRoom(admin, made));
  },
});
