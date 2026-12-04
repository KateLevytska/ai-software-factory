import { AccountRole } from '../accounts.ts';
import { test as base } from '../fixtures.ts';
import { createOwnedHotel, type Caller } from '../hotels.ts';
import { buildPhoto, createPhoto, PhotoFormat } from '../photos.ts';
import { createSignedInUser } from '../profile.ts';

interface HotelRef {
  id: string;
  name: string;
  timeZone: string;
}

/**
 * `admin`: a new admin (test support) as the caller; `hotel`: a hotel it added, removed with the
 * test's data; `createFreePhotoId`: uploads a photo no record holds and returns its id (QA-DATA-07).
 */
export const test = base.extend<{
  admin: Caller;
  hotel: HotelRef;
  createFreePhotoId: () => Promise<string>;
}>({
  admin: async ({ api, made }, use) => {
    const { token } = await createSignedInUser(api, made, AccountRole.Admin);
    await use({ api, token });
  },
  hotel: async ({ admin, made }, use) => {
    await use(await createOwnedHotel(admin, made));
  },
  createFreePhotoId: async ({ api, admin, made }, use) => {
    const uploader = { token: admin.token ?? '', made };
    await use(async () => (await createPhoto(api, uploader, buildPhoto(PhotoFormat.Png))).id);
  },
});
