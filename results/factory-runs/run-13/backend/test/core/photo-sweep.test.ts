// B-22 AC-7 (UC-19): a photo uploaded and taken by no save within a day is removed with its files.
import { describe, expect, it } from 'vitest';
import { removeUntakenPhotos } from '../../src/core/photo-sweep.ts';
import { testApp } from '../support/app.ts';
import { insertHotel, insertPhoto, insertUser, openTestDb } from '../support/db.ts';

const MS_PER_HOUR = 3_600_000;

/** A photo with a rendition file, created `hours` ago. */
async function seedPhoto(app: Awaited<ReturnType<typeof testApp>>, hours: number) {
  const db = openTestDb();
  const photo = await insertPhoto(db);
  await db
    .updateTable('photos')
    .set({ created_at: new Date(app.deps.clock.realNow().getTime() - hours * MS_PER_HOUR) })
    .where('id', '=', photo.id)
    .execute();
  await app.deps.files.put(`photos/${photo.id}`, Buffer.from('x'), 'image/webp');
  return photo;
}

const findPhoto = (id: string) =>
  openTestDb().selectFrom('photos').select('id').where('id', '=', id).executeTakeFirst();

describe('the sweep of untaken photos', () => {
  it('B-22 AC-7: removes a photo nobody took within a day with its renditions and files, and keeps the rest', async () => {
    const app = await testApp();
    const db = openTestDb();
    const stale = await seedPhoto(app, 25);
    const fresh = await seedPhoto(app, 23);
    const owned = await seedPhoto(app, 48);
    const hotel = await insertHotel(db);
    await db
      .updateTable('photos')
      .set({ hotel_id: hotel.id, position: 0 })
      .where('id', '=', owned.id)
      .execute();
    const profile = await seedPhoto(app, 48);
    await insertUser(db, { photo_id: profile.id });

    const removed = await removeUntakenPhotos(app.deps);

    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await findPhoto(stale.id)).toBeUndefined();
    expect(await app.deps.files.get(`photos/${stale.id}`)).toBeUndefined();
    const renditions = await db
      .selectFrom('photo_renditions')
      .select('photo_id')
      .where('photo_id', '=', stale.id)
      .execute();
    expect(renditions).toEqual([]);
    for (const kept of [fresh, owned, profile]) {
      expect(await findPhoto(kept.id)).toBeDefined();
      expect(await app.deps.files.get(`photos/${kept.id}`)).toBeDefined();
    }
  });

  it('B-22 AC-7: two sweeps at once remove a stale photo once and never fail', async () => {
    const app = await testApp();
    const stale = await seedPhoto(app, 30);

    const counts = await Promise.all([
      removeUntakenPhotos(app.deps),
      removeUntakenPhotos(app.deps),
    ]);

    expect(await findPhoto(stale.id)).toBeUndefined();
    expect(counts.reduce((sum, count) => sum + count, 0)).toBeGreaterThanOrEqual(1);
  });
});
