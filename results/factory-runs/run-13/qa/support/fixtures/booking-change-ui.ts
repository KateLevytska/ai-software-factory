import { createCustomerBooking } from '../customer-journey.ts';
import { test as base } from './customer-journey.ts';

/**
 * Adds to the journey's fixtures `bookingId`: the signed-in customer's booking of the journey's
 * first hotel for the journey's stay (two guests, REQUESTED), made as the customer makes it.
 */
export const test = base.extend<{ bookingId: string }>({
  bookingId: async ({ api, customer, journey }, use) => {
    await use(
      await createCustomerBooking(api, customer, { room: journey.hotel, stay: journey.stay })
    );
  },
});
