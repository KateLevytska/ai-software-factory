import { expect } from '@playwright/test';
import { test } from '../support/fixtures/room-booking.ts';
import { readLayoutWidths, readOwnWidth } from '../support/layout.ts';
import { BookingDialogState, buildRoomStay, ROOM_GUESTS } from '../support/room-booking.ts';
import { ALL_VIEWPORTS } from '../support/viewports.ts';
import { RoomBookingPage } from './room-booking.page.ts';

const DIALOG_STATES = [
  BookingDialogState.Room,
  BookingDialogState.SignIn,
  BookingDialogState.Phone,
  BookingDialogState.Booked,
];

for (const width of ALL_VIEWPORTS) {
  for (const state of DIALOG_STATES) {
    test(`F-22 AC-6: at ${width} px the dialog with ${state} does not scroll sideways`, async ({
      page,
      api,
      made,
      photoRoom,
    }) => {
      const view = new RoomBookingPage(page);
      await view.openDialogInState(
        state,
        { api, made },
        { room: photoRoom, stay: buildRoomStay(photoRoom), guests: ROOM_GUESTS, width }
      );

      const widths = await readLayoutWidths(page);
      const own = await readOwnWidth(view.dialog);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
      expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
    });
  }
}
