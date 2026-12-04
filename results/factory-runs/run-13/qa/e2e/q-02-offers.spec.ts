import { HotelPage } from './hotel-page.page.ts';
import { createCustomerWithPhone } from '../support/bookings.ts';
import { createCustomerBooking, JOURNEY_NIGHTS } from '../support/customer-journey.ts';
import { addDays } from '../support/dates.ts';
import { test } from '../support/fixtures/customer-journey.ts';

test('Q-02 AC-2: the booked room is not offered to another visitor for the stay @BKG-INV-001', async ({
  page,
  api,
  made,
  journey,
}) => {
  const { hotel, stay } = journey;
  const hotelPage = new HotelPage(page);
  await hotelPage.expectOffered(hotel.hotel.id, stay, hotel.room.name);

  const owner = await createCustomerWithPhone(api, made);
  await createCustomerBooking(api, owner.user, { room: hotel, stay });
  await hotelPage.expectNothingOffered(hotel.hotel.id, stay, hotel.room.name);
});

test('Q-02 AC-2: the booked room is offered from the check-out date @BKG-INV-001', async ({
  page,
  api,
  made,
  journey,
}) => {
  const { hotel, stay } = journey;
  const owner = await createCustomerWithPhone(api, made);
  await createCustomerBooking(api, owner.user, { room: hotel, stay });
  await new HotelPage(page).expectOffered(
    hotel.hotel.id,
    { checkIn: stay.checkOut, checkOut: addDays(stay.checkOut, JOURNEY_NIGHTS) },
    hotel.room.name
  );
});
