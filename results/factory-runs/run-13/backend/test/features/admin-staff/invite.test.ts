// B-24 AC-1, AC-2, AC-6: POST /admin/staff (UC-21, BKG-STAFF-001) — who is invited, with which hotels,
// the code that is mailed, one account per e-mail even when two invitations arrive together, and who may ask.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { EmailKind, UserStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../../src/core/staff-limits.ts';
import type { StaffMember } from '../../../src/features/admin-staff/schemas.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  listSentEmails,
  readProblem,
  readProblemFields,
  signIn,
  testApp,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';
import { saveNewHotel } from '../../support/hotels.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import {
  createInvitedEmail,
  getStaff,
  INVITED_PASSWORD,
  postInvitation,
} from '../../support/staff.ts';

const { confirmationCodeDigits: CODE_DIGITS } = PRODUCT_CONFIG.accounts;

describe('POST /admin/staff: an invitation', () => {
  it('B-24 AC-1: a receptionist with a hotel is INVITED with that hotel, gets a code, and cannot sign in yet @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const email = createInvitedEmail();

    const response = await postInvitation(app, admin, {
      email,
      role: Role.Receptionist,
      hotelIds: [hotel.id],
    });

    expect(response.statusCode).toBe(201);
    expect(response.json<StaffMember>()).toMatchObject({
      email,
      role: Role.Receptionist,
      status: UserStatus.Invited,
      firstName: null,
      lastName: null,
      lastSignInAt: null,
      hotels: [{ id: hotel.id, name: hotel.name }],
    });
    const [mail] = await listSentEmails(app, email);
    expect(mail?.kind).toBe(EmailKind.InvitationCode);
    expect(mail?.code).toMatch(new RegExp(`^\\d{${CODE_DIGITS}}$`));
    expect((await signIn(app, { email, password: INVITED_PASSWORD })).statusCode).toBe(401);
  });

  it('B-24 AC-1: an admin is INVITED with no hotel @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const email = createInvitedEmail();

    const response = await postInvitation(app, admin, { email, role: Role.Admin });

    expect(response.statusCode).toBe(201);
    expect(response.json<StaffMember>()).toMatchObject({
      role: Role.Admin,
      status: UserStatus.Invited,
      hotels: [],
    });
    expect(await listSentEmails(app, email)).toHaveLength(1);
  });

  it('B-24 AC-2: a receptionist without a hotel is 422 at hotelIds and nothing is stored @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const email = createInvitedEmail();

    const none = await postInvitation(app, admin, { email, role: Role.Receptionist });
    const empty = await postInvitation(app, admin, {
      email,
      role: Role.Receptionist,
      hotelIds: [],
    });

    for (const response of [none, empty]) {
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['hotelIds']);
      expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
    }
    expect(await listSentEmails(app, email)).toHaveLength(0);
    expect(
      await openTestDb().selectFrom('users').select('id').where('email', '=', email).execute()
    ).toEqual([]);
  });

  it('B-24 AC-2: more hotels than a receptionist may serve is 422 at hotelIds @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotelIds = Array.from({ length: MAX_HOTELS_PER_RECEPTIONIST + 1 }, () => randomUUID());

    const response = await postInvitation(app, admin, {
      email: createInvitedEmail(),
      role: Role.Receptionist,
      hotelIds,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['hotelIds']);
  });

  it('B-24 AC-2: an admin with hotels, a hotel that does not exist and an id that is no id are 422 at hotelIds @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const send = (role: Role, hotelIds: string[]) =>
      postInvitation(app, admin, { email: createInvitedEmail(), role, hotelIds });

    const responses = await Promise.all([
      send(Role.Admin, [hotel.id]),
      send(Role.Receptionist, [randomUUID()]),
      send(Role.Receptionist, ['not-an-id']),
    ]);

    for (const response of responses) {
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['hotelIds']);
    }
  });

  it('B-24 AC-2: a malformed e-mail is 422 at the field email, a customer role is no staff role @BKG-AUTH-002', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const malformed = await postInvitation(app, admin, { email: 'guest@hotel', role: Role.Admin });
    const customer = await postInvitation(app, admin, {
      email: createInvitedEmail(),
      role: Role.Customer,
    });

    expect(malformed.statusCode).toBe(422);
    expect(readProblemFields(malformed)).toEqual(['email']);
    expect(customer.statusCode).toBe(422);
    expect(readProblemFields(customer)).toEqual(['role']);
  });

  it('B-24 AC-2: an e-mail that has an account is 409 at the field email, in any letter case @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const existing = await createUser(app, { role: Role.Customer });

    const same = await postInvitation(app, admin, { email: existing.email, role: Role.Admin });
    const upper = await postInvitation(app, admin, {
      email: existing.email.toUpperCase(),
      role: Role.Admin,
    });

    for (const response of [same, upper]) {
      expect(response.statusCode).toBe(409);
      expect(readProblemFields(response)).toEqual(['email']);
      expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
    }
    expect(await listSentEmails(app, existing.email)).toHaveLength(0);
  });

  it('B-24 AC-2: two invitations of one e-mail at once leave one account, one 201 and one 409 @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const email = createInvitedEmail();
    const hotel = await saveNewHotel(app, admin);
    const send = () =>
      postInvitation(app, admin, { email, role: Role.Receptionist, hotelIds: [hotel.id] });

    const codes = (await Promise.all([send(), send()])).map(response => response.statusCode).sort();

    expect(codes).toEqual([201, 409]);
    const rows = await openTestDb()
      .selectFrom('users')
      .select('id')
      .where('email', '=', email)
      .execute();
    expect(rows).toHaveLength(1);
    expect(await listSentEmails(app, email)).toHaveLength(1);
    const assigned = await openTestDb()
      .selectFrom('hotel_receptionists')
      .select('hotel_id')
      .where('user_id', '=', rows[0]?.id ?? '')
      .execute();
    expect(assigned).toHaveLength(1);
  });
});

describe('the admin operations of the staff: who may ask', () => {
  it('B-24 AC-6: without a session 401, as a customer or a receptionist 403, on both operations @BKG-AUTH-001', async () => {
    const app = await testApp();
    const customer = bearer((await createSignedInUser(app, Role.Customer)).session);
    const receptionist = bearer((await createSignedInUser(app, Role.Receptionist)).session);
    const body = { email: createInvitedEmail(), role: Role.Admin };

    const anonymous = [
      await app.inject({ method: 'GET', url: '/admin/staff' }),
      await app.inject({ method: 'POST', url: '/admin/staff', payload: body }),
    ];
    const forbidden = [
      await getStaff(app, customer),
      await postInvitation(app, customer, body),
      await getStaff(app, receptionist),
      await postInvitation(app, receptionist, body),
    ];

    expect(anonymous.map(response => response.statusCode)).toEqual([401, 401]);
    expect(forbidden.map(response => response.statusCode)).toEqual([403, 403, 403, 403]);
    expect(forbidden.map(response => readProblem(response).rule)).toEqual(
      Array(forbidden.length).fill(RuleId.BkgAuth001)
    );
    expect(await listSentEmails(app, body.email)).toHaveLength(0);
  });
});
