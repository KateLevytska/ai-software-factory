import { mergeTests } from '@playwright/test';
import { createBookableRoom, type BookableRoom } from '../bookings.ts';
import { test as bookings } from './bookings.ts';
import { test as browser } from './browser.ts';

/** What the room of the dialog shows besides the facts every room has: its words and its photos. */
export const ROOM_DESCRIPTION = 'QA room for the dialog';
export const ROOM_PHOTO_COUNT = 3;
export const ROOM_NIGHT_PRICE = 1500.5;

/**
 * The browser project's fixtures with the bookings' (`customer` with a phone, `stayRoom`) and
 * `photoRoom`: a hotel with one room of `ROOM_PHOTO_COUNT` photos, a description and a price, which
 * the admin of the test added. All of it is removed with the test's data (QA-DATA-07).
 */
export const test = mergeTests(browser, bookings).extend<{ photoRoom: BookableRoom }>({
  photoRoom: async ({ admin, made, createFreePhotoId }, use) => {
    const photoIds: string[] = [];
    for (let count = 0; count < ROOM_PHOTO_COUNT; count += 1)
      photoIds.push(await createFreePhotoId());
    await use(
      await createBookableRoom(admin, made, {
        room: { photoIds, description: ROOM_DESCRIPTION, pricePerNight: ROOM_NIGHT_PRICE },
      })
    );
  },
});
