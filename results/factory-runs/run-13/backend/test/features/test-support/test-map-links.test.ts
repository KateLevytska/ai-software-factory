// B-09 AC-3: POST /test/map-links — a test says where a short Google Maps link leads, and cleanup and sweep forget it.
import { describe, expect, it } from 'vitest';
import { readProblemFields, testApp } from '../../support/app.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { buildHotelSave, PLACE_LINK, postHotel, registerMapLink } from '../../support/hotels.ts';

const SHORT_LINK = 'https://maps.app.goo.gl/test-support';

type App = Awaited<ReturnType<typeof testApp>>;

const post = (app: App, url: string, payload?: object) =>
  app.inject({ method: 'POST', url, ...(payload ? { payload } : {}) });

describe('POST /test/map-links', () => {
  it('B-09 AC-3: a registered short link leads where the test said, and an unregistered one nowhere', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    expect((await registerMapLink(app, SHORT_LINK, PLACE_LINK)).statusCode).toBe(204);

    const known = await postHotel(app, admin, buildHotelSave({ mapLink: SHORT_LINK }));
    const unknown = await postHotel(app, admin, buildHotelSave({ mapLink: `${SHORT_LINK}-other` }));

    expect(known.statusCode).toBe(201);
    expect(unknown.statusCode).toBe(422);
    expect(readProblemFields(unknown)).toEqual(['mapLink']);
  });

  it('B-09 AC-3: a link or a target that is no web address is 422 at its field', async () => {
    const app = await testApp();

    const noLink = await registerMapLink(app, 'lviv', PLACE_LINK);
    const noTarget = await registerMapLink(app, SHORT_LINK, 'ftp://example.com');
    const blank = await post(app, '/test/map-links', { link: ' ', target: PLACE_LINK });

    expect([noLink.statusCode, readProblemFields(noLink)]).toEqual([422, ['link']]);
    expect([noTarget.statusCode, readProblemFields(noTarget)]).toEqual([422, ['target']]);
    expect([blank.statusCode, readProblemFields(blank)]).toEqual([422, ['link']]);
  });

  it('B-09 AC-3: without test support there is no such route', async () => {
    const app = await testApp({ enableTestSupport: false });

    expect((await registerMapLink(app, SHORT_LINK, PLACE_LINK)).statusCode).toBe(404);
  });

  it('B-09 AC-3: a cleanup forgets the named links and counts them, and an unknown one counts for nothing', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    await registerMapLink(app, SHORT_LINK, PLACE_LINK);

    const cleaned = await post(app, '/test/cleanup', {
      mapLinks: [SHORT_LINK, `${SHORT_LINK}-none`],
    });

    expect(cleaned.json()).toMatchObject({ mapLinks: 1 });
    const after = await postHotel(app, admin, buildHotelSave({ mapLink: SHORT_LINK }));
    expect(after.statusCode).toBe(422);
  });

  it('B-09 AC-3: a sweep forgets every registered link', async () => {
    const app = await testApp();
    await registerMapLink(app, SHORT_LINK, PLACE_LINK);
    await registerMapLink(app, `${SHORT_LINK}-second`, PLACE_LINK);

    const swept = await post(app, '/test/sweep');

    expect(swept.json()).toMatchObject({ mapLinks: 2 });
    // The sweep took the test users too: an admin of its own asks again.
    const admin = await createAdminHeaders(app);
    const after = await postHotel(app, admin, buildHotelSave({ mapLink: SHORT_LINK }));
    expect(after.statusCode).toBe(422);
    expect((await post(app, '/test/sweep')).json()).toMatchObject({ mapLinks: 0 });
  });
});
