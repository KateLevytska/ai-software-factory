import { AccountRole } from '../support/accounts.ts';
import { buildDeskStay, buildVisitor, DESK_BOOKINGS_PATH } from '../support/desk-create.ts';
import { expect, test } from '../support/fixtures/new-booking.ts';
import { recordApiRequests } from '../support/network.ts';
import { buildCreatedText, NEW_BOOKING_TEXT } from '../support/new-booking-texts.ts';
import { createSignedInUser } from '../support/profile.ts';
import {
  buildBookingsCount,
  buildGuestLine,
  buildGuestsText,
  readStateWord,
  RECEPTION_TEXT,
} from '../support/reception-texts.ts';

const TWO_GUESTS = 2;

test('F-32 AC-1: a visitor is booked a room and the booking is in the list as confirmed @BKG-DESK-001', async ({
  page,
  reception,
  bookingDialog,
  frontDesk,
}) => {
  const visitor = buildVisitor();
  const requests = recordApiRequests(page);
  await bookingDialog.prepareVisitorBooking(visitor, buildDeskStay(frontDesk), frontDesk.room.name);
  await expect(bookingDialog.create).toBeEnabled();
  await bookingDialog.create.click();

  await expect(page.getByText(buildCreatedText(visitor.firstName, visitor.lastName))).toBeVisible();
  await expect(page.getByText(NEW_BOOKING_TEXT.createdTitle)).toBeVisible();
  await expect(bookingDialog.dialog).toBeHidden();
  const card = reception.locateCard(visitor.lastName);
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(readStateWord('CONFIRMED'));
  await expect(card).toContainText(
    buildGuestLine(RECEPTION_TEXT.visitor, visitor.firstName, visitor.lastName)
  );
  await expect(card).toContainText(visitor.phone);
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  const posts = requests.filter(
    request => request.method === 'POST' && request.path === DESK_BOOKINGS_PATH
  );
  expect(posts).toHaveLength(1);
});

test('F-32 AC-1: a customer is booked a room by e-mail and the booking is in the list as confirmed @BKG-DESK-001', async ({
  page,
  reception,
  bookingDialog,
  frontDesk,
  api,
  made,
}) => {
  const customer = await createSignedInUser(api, made, {
    role: AccountRole.Customer,
    firstName: 'Qa',
    lastName: frontDesk.lastName,
  });
  await bookingDialog.createForCustomer(
    customer.user.email,
    buildDeskStay(frontDesk),
    frontDesk.room.name
  );

  await expect(page.getByText(buildCreatedText('Qa', frontDesk.lastName))).toBeVisible();
  await expect(bookingDialog.dialog).toBeHidden();
  const card = reception.locateCard(RECEPTION_TEXT.customer);
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(readStateWord('CONFIRMED'));
  await expect(card).toContainText(
    buildGuestLine(RECEPTION_TEXT.customer, 'Qa', frontDesk.lastName)
  );
});

test("F-32 AC-1: the number of guests chosen in the dialog is the booking's @BKG-INV-002", async ({
  reception,
  bookingDialog,
  frontDesk,
}) => {
  const visitor = buildVisitor();
  await bookingDialog.typeVisitor(visitor);
  await bookingDialog.chooseGuests(TWO_GUESTS);
  await expect(bookingDialog.locateGuests(buildGuestsText(TWO_GUESTS))).toBeVisible();
  await bookingDialog.chooseStay(buildDeskStay(frontDesk));
  await bookingDialog.chooseRoom(frontDesk.room.name);
  await bookingDialog.create.click();

  const card = reception.locateCard(visitor.lastName);
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(buildGuestsText(TWO_GUESTS));
});

test('F-32 AC-1: «Створити» is disabled until the guest, the stay and the room are chosen', async ({
  bookingDialog,
  frontDesk,
}) => {
  await expect(bookingDialog.create).toBeDisabled();
  await bookingDialog.typeVisitor(buildVisitor());
  await expect(bookingDialog.create).toBeDisabled();
  await bookingDialog.chooseStay(buildDeskStay(frontDesk));
  await expect(bookingDialog.create).toBeDisabled();
  await bookingDialog.chooseRoom(frontDesk.room.name);
  await expect(bookingDialog.create).toBeEnabled();
});

test('F-32 AC-1: closing the dialog with «Скасувати» creates no booking', async ({
  page,
  reception,
  bookingDialog,
  frontDesk,
}) => {
  const visitor = buildVisitor();
  const requests = recordApiRequests(page);
  await bookingDialog.prepareVisitorBooking(visitor, buildDeskStay(frontDesk), frontDesk.room.name);
  await expect(bookingDialog.create).toBeEnabled();
  await bookingDialog.cancel.click();

  await expect(bookingDialog.dialog).toBeHidden();
  await reception.submitSearch();
  await expect(reception.locateCard(visitor.lastName)).toHaveCount(0);
  await expect(reception.count).toHaveText(buildBookingsCount(0));
  expect(requests.filter(request => request.method === 'POST')).toEqual([]);
});

test('F-32 AC-4: a receptionist who serves one hotel is not asked for the hotel', async ({
  bookingDialog,
}) => {
  await expect(bookingDialog.room).toBeVisible();
  await expect(bookingDialog.hotel).toHaveCount(0);
});
