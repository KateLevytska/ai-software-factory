// B-24 AC-3, AC-4, AC-6: POST /auth/invitations/accept and /code (UC-21) — the invited person sets
// their name and password with the code, the code is used once, and a new code replaces the old one.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { CODE_MINUTES } from '../../../src/core/email-codes.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import type { StaffMember } from '../../../src/features/admin-staff/schemas.ts';
import {
  bearer,
  createUser,
  listSentEmails,
  readLatestCode,
  readProblemFields,
  readSession,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import {
  buildAcceptance,
  createInvitedEmail,
  getStaff,
  INVITED_PASSWORD,
  createInvitedReceptionist,
  postAcceptance,
  postInvitation,
} from '../../support/staff.ts';

const { confirmationCodeDigits: CODE_DIGITS } = PRODUCT_CONFIG.accounts;
const MS_PER_MINUTE = 60_000;
const SENT_AT = new Date(`${TODAY}T12:00:00Z`).getTime();

const postCodeRequest = (app: FastifyInstance, email: string) =>
  app.inject({ method: 'POST', url: '/auth/invitations/code', payload: { email } });

const buildOtherCode = (code: string): string =>
  (code === '0'.repeat(CODE_DIGITS) ? '1' : '0').repeat(CODE_DIGITS);

describe('POST /auth/invitations/accept', () => {
  it('B-24 AC-3: the right code makes the account ACTIVE and signed in with its role, and the new password signs in @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);

    const response = await postAcceptance(app, await buildAcceptance(app, member.email));

    expect(response.statusCode).toBe(200);
    const session = readSession(response);
    expect(session.user).toMatchObject({
      id: member.id,
      role: Role.Receptionist,
      firstName: 'Olena',
      lastName: 'Kovalenko',
      email: member.email,
    });
    const me = await app.inject({ method: 'GET', url: '/me', headers: bearer(session) });
    expect(me.statusCode).toBe(200);
    expect(
      (await signIn(app, { email: member.email, password: INVITED_PASSWORD })).statusCode
    ).toBe(200);
    const listed = (await getStaff(app, admin, { query: member.email })).json<{
      items: StaffMember[];
    }>();
    expect(listed.items[0]).toMatchObject({ status: UserStatus.Active, firstName: 'Olena' });
    expect(listed.items[0]?.lastSignInAt).not.toBeNull();
  });

  it('B-24 AC-6: the accepted receptionist is in GET /admin/receptionists, an invited one is not @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const find = async () =>
      (
        await app.inject({
          method: 'GET',
          url: '/admin/receptionists',
          headers: admin,
          query: { query: member.email },
        })
      ).json<{ items: { id: string; hotelIds: string[] }[] }>().items;

    expect(await find()).toEqual([]);
    await postAcceptance(app, await buildAcceptance(app, member.email));

    expect(await find()).toEqual([
      {
        id: member.id,
        hotelIds: [member.hotelId],
        firstName: 'Olena',
        lastName: 'Kovalenko',
        email: member.email,
      },
    ]);
  });

  it('B-24 AC-3: an admin accepts as an admin @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const email = createInvitedEmail();
    await postInvitation(app, admin, { email, role: Role.Admin });

    const response = await postAcceptance(app, await buildAcceptance(app, email));

    expect(response.statusCode).toBe(200);
    expect(readSession(response).user.role).toBe(Role.Admin);
  });

  it('B-24 AC-3: a wrong code is 422 at the field code, the account stays INVITED and the right code still works', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const acceptance = await buildAcceptance(app, member.email);

    const wrong = await postAcceptance(app, {
      ...acceptance,
      code: buildOtherCode(String(acceptance.code)),
    });

    expect(wrong.statusCode).toBe(422);
    expect(readProblemFields(wrong)).toEqual(['code']);
    expect(
      (await signIn(app, { email: member.email, password: INVITED_PASSWORD })).statusCode
    ).toBe(401);
    expect((await postAcceptance(app, acceptance)).statusCode).toBe(200);
  });

  it('B-24 AC-3: an expired code is 422 at the field code, a code at the limit is valid', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const acceptance = await buildAcceptance(app, member.email);
    const setNow = (afterMs: number) =>
      app.inject({
        method: 'PUT',
        url: '/test/clock',
        payload: { now: new Date(SENT_AT + afterMs).toISOString() },
      });
    await setNow(CODE_MINUTES * MS_PER_MINUTE + 1);

    const expired = await postAcceptance(app, acceptance);

    expect(expired.statusCode).toBe(422);
    expect(readProblemFields(expired)).toEqual(['code']);
    await setNow(CODE_MINUTES * MS_PER_MINUTE);
    expect((await postAcceptance(app, acceptance)).statusCode).toBe(200);
  });

  it('B-24 AC-3: an account that is not INVITED, and an unknown e-mail, are 422 at the field code', async () => {
    const app = await testApp();
    const active = await createUser(app, { role: Role.Receptionist });
    const body = {
      code: '1'.repeat(CODE_DIGITS),
      firstName: 'Olena',
      lastName: 'Kovalenko',
      password: INVITED_PASSWORD,
    };

    const responses = [
      await postAcceptance(app, { ...body, email: active.email }),
      await postAcceptance(app, { ...body, email: createInvitedEmail() }),
    ];

    for (const response of responses) {
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['code']);
    }
    expect((await signIn(app, active)).statusCode).toBe(200);
  });

  it('B-24 AC-3: a code is used once, and two acceptances at once accept once @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const acceptance = await buildAcceptance(app, member.email);

    const codes = (
      await Promise.all([
        postAcceptance(app, acceptance),
        postAcceptance(app, { ...acceptance, firstName: 'Iryna' }),
      ])
    )
      .map(response => response.statusCode)
      .sort();

    expect(codes).toEqual([200, 422]);
    expect((await postAcceptance(app, acceptance)).statusCode).toBe(422);
    const row = await openTestDb()
      .selectFrom('users')
      .select('status')
      .where('id', '=', member.id)
      .executeTakeFirstOrThrow();
    expect(row.status).toBe(UserStatus.Active);
  });

  it('B-24 AC-3: a weak password, a bad name and a malformed e-mail are 422 at their fields @BKG-AUTH-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const acceptance = await buildAcceptance(app, member.email);

    const weak = await postAcceptance(app, { ...acceptance, password: 'password1' });
    const name = await postAcceptance(app, { ...acceptance, firstName: 'O1', lastName: '' });
    const email = await postAcceptance(app, { ...acceptance, email: 'guest@hotel' });

    expect(readProblemFields(weak)).toEqual(['password']);
    expect(readProblemFields(name)).toEqual(['firstName', 'lastName']);
    expect(readProblemFields(email)).toEqual(['email']);
    expect((await postAcceptance(app, acceptance)).statusCode).toBe(200);
  });
});

describe('POST /auth/invitations/code', () => {
  it('B-24 AC-4: a new code replaces the earlier one: the old is 422, the new accepts', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);
    const first = await readLatestCode(app, member.email);

    const response = await postCodeRequest(app, member.email);

    expect(response.statusCode).toBe(204);
    expect(await listSentEmails(app, member.email)).toHaveLength(2);
    const second = await readLatestCode(app, member.email);
    const acceptance = await buildAcceptance(app, member.email);
    if (first !== second) {
      const old = await postAcceptance(app, { ...acceptance, code: first });
      expect(old.statusCode).toBe(422);
    }
    expect((await postAcceptance(app, { ...acceptance, code: second })).statusCode).toBe(200);
  });

  it('B-24 AC-4: the answer is the same for an unknown e-mail and for an account that is not invited, and nothing is mailed', async () => {
    const app = await testApp();
    const active = await createUser(app, { role: Role.Receptionist });
    const unknown = createInvitedEmail();
    const admin = await createAdminHeaders(app);
    const member = await createInvitedReceptionist(app, admin);

    const known = await postCodeRequest(app, member.email);
    const responses = [
      await postCodeRequest(app, unknown),
      await postCodeRequest(app, active.email),
    ];

    for (const response of responses) {
      expect(response.statusCode).toBe(known.statusCode);
      expect(response.body).toBe(known.body);
    }
    expect(await listSentEmails(app, unknown)).toHaveLength(0);
    expect(await listSentEmails(app, active.email)).toHaveLength(0);
  });

  it('B-24 AC-4: a malformed e-mail is 422 at the field email @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await postCodeRequest(app, 'guest@hotel');

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
  });
});
