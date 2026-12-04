import { NewBookingDialog } from '../../e2e/new-booking.page.ts';
import { test as base } from './reception.ts';

/**
 * The browser fixtures of the front desk with `bookingDialog`: `/reception` is open for the
 * receptionist of `frontDesk` and the dialog «Нове бронювання» is open over it.
 */
export const test = base.extend<{ bookingDialog: NewBookingDialog }>({
  bookingDialog: async ({ page, reception }, use) => {
    await reception.open();
    const dialog = new NewBookingDialog(page);
    await dialog.open();
    await use(dialog);
  },
});

export { expect } from '@playwright/test';
