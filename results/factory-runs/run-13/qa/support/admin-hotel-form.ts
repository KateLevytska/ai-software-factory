import { expect, type APIRequestContext } from '@playwright/test';
import {
  buildHotelSave,
  buildWebAddress,
  createHotel,
  readHotel,
  sendHotelList,
  type AdminHotel,
  type HotelDesk,
  type HotelSave,
} from './hotels.ts';
import { hasStatus, HttpStatus } from './http.ts';
import { buildPhoto, createPhoto, PhotoFormat, type PhotoPaths } from './photos.ts';

const FIRST_PHOTO_WIDTH_PX = 8;

/** A hotel (through the API) that already has `count` photos, in the order they were made; returns it with the photos. */
export async function createHotelWithPhotos(
  api: APIRequestContext,
  desk: HotelDesk,
  options: { count: number; overrides?: Partial<HotelSave> }
): Promise<{ hotel: AdminHotel; photos: PhotoPaths[] }> {
  const photos: PhotoPaths[] = [];
  for (let index = 0; index < options.count; index++) {
    photos.push(
      await createPhoto(
        api,
        { token: desk.token, made: desk.made },
        buildPhoto(PhotoFormat.Png, { width: FIRST_PHOTO_WIDTH_PX + index })
      )
    );
  }
  const hotel = await createHotel(
    api,
    desk,
    buildHotelSave({ photoIds: photos.map(photo => photo.id), ...options.overrides })
  );
  return { hotel, photos };
}

/** The hotel the form saved under the name: exactly one is in the admin's list; registers it for the cleanup and reads it. */
export async function readSavedHotelNamed(
  api: APIRequestContext,
  desk: HotelDesk,
  name: string
): Promise<AdminHotel> {
  let id = '';
  await expect
    .poll(async () => {
      const response = await sendHotelList(api, desk.token, { query: name });
      if (!hasStatus(response, HttpStatus.Ok)) return -1;
      const page = (await response.json()) as { items: { id: string }[] };
      id = page.items[0]?.id ?? '';
      return page.items.length;
    })
    .toBe(1);
  desk.hotels.hotelIds.push(id);
  return readHotel(api, desk.token, id);
}

const UNREADABLE_HOST = 'example.com';
const UNREADABLE_PATH = '/not-a-place';

/** A link no coordinates can be read from (DEF-FORM-02): the server answers 422 at `mapLink`. */
export function buildUnreadableMapLink(): string {
  return buildWebAddress(UNREADABLE_HOST, UNREADABLE_PATH);
}
