import { AccountRole, generateEmail, joinEmail } from '../support/accounts.ts';
import { buildDeskStay, buildVisitor, DESK_BOOKINGS_PATH } from '../support/desk-create.ts';
import { expect, test } from '../support/fixtures/new-booking.ts';
import { recordApiRequests } from '../support/network.ts';
import {
  buildCreatedText,
  buildNoCustomerText,
  NEW_BOOKING_TEXT,
} from '../support/new-booking-texts.ts';
import { createSignedInUser } from '../support/profile.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';
import { buildBookingsCount } from '../support/reception-texts.ts';
import { REGISTER_NAME_FIELDS, REGISTER_TEXT } from '../support/register-texts.ts';

const NO_DOT_EMAIL = joinEmail('guest', 'hotel');

const FIELD_ROWS = [
  {
    name: 'a first name that is too short',
    field: 'firstName',
    value: '1',
    error: REGISTER_NAME_FIELDS[0].rule,
  },
  {
    name: 'a last name that is too short',
    field: 'lastName',
    value: 'x',
    error: REGISTER_NAME_FIELDS[1].rule,
  },
  {
    name: 'a phone that is not +380XXXXXXXXX',
    field: 'phone',
    value: '123',
    error: PROFILE_TEXT.phoneInvalid,
  },
] as const;

for (const row of FIELD_ROWS) {
  test(`F-32 AC-2: ${row.name} shows its error as soon as it is typed @BKG-DESK-001`, async ({
    bookingDialog,
  }) => {
    await expect(bookingDialog.locateText(row.error)).toHaveCount(0);
    await bookingDialog[row.field].fill(row.value);
    await expect(bookingDialog[row.field]).toBeFocused();
    await expect(bookingDialog.locateText(row.error)).toBeVisible();
    await expect(bookingDialog[row.field]).toHaveAttribute('aria-invalid', 'true');
  });

  test(`F-32 AC-2: ${row.name} sends nothing, though the rest is valid @BKG-DESK-001`, async ({
    page,
    bookingDialog,
    frontDesk,
  }) => {
    const requests = recordApiRequests(page);
    const visitor = buildVisitor();
    await bookingDialog.prepareVisitorBooking(
      visitor,
      buildDeskStay(frontDesk),
      frontDesk.room.name
    );
    await expect(bookingDialog.create).toBeEnabled();
    await bookingDialog[row.field].fill(row.value);
    await expect(bookingDialog.locateText(row.error)).toBeVisible();
    await expect(bookingDialog.create).toBeDisabled();
    await bookingDialog[row.field].press('Enter');
    // The witness: a send on Enter would be a POST before the one of the corrected booking.
    await bookingDialog[row.field].fill(visitor[row.field]);
    await expect(bookingDialog.create).toBeEnabled();
    await bookingDialog.create.click();

    await expect(
      page.getByText(buildCreatedText(visitor.firstName, visitor.lastName))
    ).toBeVisible();
    expect(requests.filter(request => request.method === 'POST')).toEqual([
      { method: 'POST', path: DESK_BOOKINGS_PATH },
    ]);
  });
}

test('F-32 AC-2: a malformed e-mail shows its error at the e-mail and sends nothing @BKG-AUTH-002', async ({
  page,
  bookingDialog,
  frontDesk,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const customer = await createSignedInUser(api, made, { role: AccountRole.Customer });
  await bookingDialog.typeCustomer(customer.user.email);
  await bookingDialog.chooseStay(buildDeskStay(frontDesk));
  await bookingDialog.chooseRoom(frontDesk.room.name);
  await expect(bookingDialog.create).toBeEnabled();
  await bookingDialog.email.fill(NO_DOT_EMAIL);
  await expect(bookingDialog.locateText(REGISTER_TEXT.emailInvalid)).toBeVisible();
  await expect(bookingDialog.email).toHaveAttribute('aria-invalid', 'true');
  await expect(bookingDialog.create).toBeDisabled();
  await bookingDialog.email.press('Enter');
  // The witness: a send on Enter would be a POST before the one of the corrected booking.
  await bookingDialog.email.fill(customer.user.email);
  await expect(bookingDialog.create).toBeEnabled();
  await bookingDialog.create.click();

  await expect(page.getByText(NEW_BOOKING_TEXT.createdTitle)).toBeVisible();
  expect(requests.filter(request => request.method === 'POST')).toEqual([
    { method: 'POST', path: DESK_BOOKINGS_PATH },
  ]);
});

test('F-32 AC-2: a malformed e-mail shows its error while it is typed @BKG-AUTH-002', async ({
  bookingDialog,
}) => {
  await bookingDialog.customerButton.click();
  await expect(bookingDialog.email).toBeVisible();
  await expect(bookingDialog.locateText(REGISTER_TEXT.emailInvalid)).toHaveCount(0);
  await bookingDialog.email.fill(NO_DOT_EMAIL);

  await expect(bookingDialog.email).toBeFocused();
  await expect(bookingDialog.locateText(REGISTER_TEXT.emailInvalid)).toBeVisible();
  await expect(bookingDialog.email).toHaveAttribute('aria-invalid', 'true');
});

test('F-32 AC-2: a malformed e-mail shows no error before it is typed and shows it once the field is left @BKG-AUTH-002', async ({
  bookingDialog,
}) => {
  await bookingDialog.customerButton.click();
  await expect(bookingDialog.email).toBeVisible();
  await expect(bookingDialog.locateText(REGISTER_TEXT.emailInvalid)).toHaveCount(0);
  await bookingDialog.email.fill(NO_DOT_EMAIL);
  await bookingDialog.email.blur();
  await expect(bookingDialog.locateText(REGISTER_TEXT.emailInvalid)).toBeVisible();
});

test("F-32 AC-2: an e-mail without a customer's account shows the reason at the e-mail and books nothing @BKG-DESK-001", async ({
  reception,
  bookingDialog,
  frontDesk,
}) => {
  const email = generateEmail();
  await bookingDialog.createForCustomer(email, buildDeskStay(frontDesk), frontDesk.room.name);

  await expect(bookingDialog.locateText(buildNoCustomerText(email))).toBeVisible();
  await expect(bookingDialog.email).toHaveAttribute('aria-invalid', 'true');
  await expect(bookingDialog.dialog).toBeVisible();
  await bookingDialog.cancel.click();
  await reception.submitSearch();
  await expect(reception.count).toHaveText(buildBookingsCount(0));
});

test('F-32 AC-2: the reason at the e-mail goes when the e-mail is changed @BKG-DESK-001', async ({
  bookingDialog,
  frontDesk,
}) => {
  const email = generateEmail();
  await bookingDialog.createForCustomer(email, buildDeskStay(frontDesk), frontDesk.room.name);
  await expect(bookingDialog.locateText(buildNoCustomerText(email))).toBeVisible();
  await bookingDialog.email.fill(generateEmail());

  await expect(bookingDialog.locateText(buildNoCustomerText(email))).toHaveCount(0);
  await expect(bookingDialog.email).not.toHaveAttribute('aria-invalid', 'true');
});
