// UC-5: POST /test/users (AC-8) — a user of any role and state, and the routes that exist only with test support.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { findPasswordProblems } from '../../../src/core/formats.ts';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { Role } from '../../../src/core/security.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../../src/core/staff-limits.ts';
import {
  bearer,
  createUser,
  readProblem,
  readProblemFields,
  signIn,
  testApp,
} from '../../support/app.ts';
import { insertHotel, openTestDb } from '../../support/db.ts';

const post = (app: Awaited<ReturnType<typeof testApp>>, payload: unknown) =>
  app.inject({ method: 'POST', url: '/test/users', payload: payload as object });

describe('POST /test/users', () => {
  it.each(Object.values(Role))(
    'B-02 AC-8: creates an ACTIVE %s with credentials that sign in, and a session that works @BKG-AUTH-003',
    async role => {
      const app = await testApp();

      const user = await createUser(app, { role });

      expect(user.email).toMatch(/^qa-.+@qa\.example\.com$/);
      expect(findPasswordProblems(user.password)).toEqual([]);
      expect(user.session?.user).toMatchObject({ id: user.id, role, firstName: 'QA' });
      const out = await app.inject({
        method: 'POST',
        url: '/auth/sign-out',
        headers: bearer(user.session ?? { accessToken: '' }),
      });
      expect(out.statusCode).toBe(204);
      expect((await signIn(app, user)).statusCode).toBe(200);
    }
  );

  it('B-02 AC-8: keeps the e-mail, the names, the phone and the state the test asks for', async () => {
    const app = await testApp();
    const db = openTestDb();
    const email = `QA.Chosen.${Date.now()}@qa.example.com`;

    const user = await createUser(app, {
      role: Role.Customer,
      email,
      firstName: 'Iryna',
      lastName: 'Bondar',
      phone: '+380501234567',
    });

    const row = await db
      .selectFrom('users')
      .selectAll()
      .where('id', '=', user.id)
      .executeTakeFirstOrThrow();
    expect(row).toMatchObject({
      email,
      first_name: 'Iryna',
      last_name: 'Bondar',
      phone: '+380501234567',
      role: Role.Customer,
      status: UserStatus.Active,
    });
    expect(row.email_confirmed_at).not.toBeNull();
    expect(row.password_hash).not.toContain(user.password);
  });

  it.each([
    ['a blocked user', { status: UserStatus.Blocked }],
    ['an archived user', { status: UserStatus.Archived }],
    ['an invited user', { status: UserStatus.Invited }],
    ['a user with an unconfirmed e-mail', { emailConfirmed: false }],
  ])('B-02 AC-8: %s gets credentials and no session', async (_case, state) => {
    const app = await testApp();
    const db = openTestDb();

    const user = await createUser(app, { role: Role.Receptionist, ...state });

    expect(user.session).toBeUndefined();
    const sessions = await db
      .selectFrom('sessions')
      .select('id')
      .where('user_id', '=', user.id)
      .execute();
    expect(sessions).toEqual([]);
    expect(user.password).toEqual(expect.any(String));
  });

  it('B-02 AC-8: assigns a receptionist to the hotels the product allows, and refuses more, hotels that do not exist, a role without hotels and ids PostgreSQL cannot read — each at the field hotelIds', async () => {
    const app = await testApp();
    const db = openTestDb();
    // `domain.staff.hotelsPerReceptionist` decides: one hotel, or a few.
    const hotels = await Promise.all(
      Array.from({ length: Math.min(MAX_HOTELS_PER_RECEPTIONIST, 2) }, () => insertHotel(db))
    );
    const hotelIds = hotels.map(hotel => hotel.id);

    const user = await createUser(app, { role: Role.Receptionist, hotelIds });
    const tooMany = await post(app, {
      role: Role.Receptionist,
      hotelIds: Array.from({ length: MAX_HOTELS_PER_RECEPTIONIST + 1 }, () => randomUUID()),
    });
    const missing = await post(app, { role: Role.Receptionist, hotelIds: [randomUUID()] });
    const customer = await post(app, { role: Role.Customer, hotelIds });
    const malformed = await post(app, { role: Role.Receptionist, hotelIds: ['not-an-id'] });
    const urn = await post(app, {
      role: Role.Receptionist,
      hotelIds: [`urn:uuid:${randomUUID()}`],
    });

    const assigned = await db
      .selectFrom('hotel_receptionists')
      .select('hotel_id')
      .where('user_id', '=', user.id)
      .execute();
    expect(assigned.map(row => row.hotel_id).sort()).toEqual([...hotelIds].sort());
    for (const refused of [tooMany, missing, customer, malformed, urn]) {
      expect(refused.statusCode).toBe(422);
      expect(readProblemFields(refused)).toEqual([expect.stringContaining('hotelIds')]);
    }
    expect(readProblem(missing).errors).toEqual([
      { field: 'hotelIds', message: 'A hotel of hotelIds does not exist.' },
    ]);
    expect(readProblem(customer).errors?.[0]?.field).toBe('hotelIds');
  });

  it('B-02 AC-8: an e-mail outside the format, a bad name or phone and an unknown property are 422 naming the field @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await post(app, {
      role: Role.Customer,
      email: 'guest@hotel',
      firstName: '1',
      phone: '0501234567',
      portal: 'x',
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email', 'firstName', 'phone', 'portal']);
    expect((await post(app, { role: 'GUEST' })).statusCode).toBe(422);
    expect((await post(app, {})).statusCode).toBe(422);
  });

  it('B-02 AC-8: an e-mail that is taken is a 409, whatever its letter case', async () => {
    const app = await testApp();
    const first = await createUser(app, { role: Role.Customer });

    const second = await post(app, { role: Role.Customer, email: first.email.toUpperCase() });

    expect(second.statusCode).toBe(409);
    expect(readProblem(second)).toMatchObject({ title: 'Conflict', rule: 'BKG-STAFF-001' });
  });

  it('B-02 AC-8: of two users made at once with one e-mail, one is created and the other is a 409', async () => {
    const app = await testApp();
    const db = openTestDb();
    const email = `qa-race-${Date.now()}@qa.example.com`;

    const answers = await Promise.all([
      post(app, { role: Role.Customer, email }),
      post(app, { role: Role.Customer, email }),
    ]);

    // Whichever request reaches the database first, the unique index lets one in.
    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 409]);
    const rows = await db.selectFrom('users').select('id').where('email', '=', email).execute();
    expect(rows).toHaveLength(1);
  });
});

describe('without test support', () => {
  it('B-02 AC-8: every /test/ path is answered 404 as a problem', async () => {
    const app = await testApp({ enableTestSupport: false });

    const answers = [
      await post(app, { role: Role.Customer }),
      await app.inject({ method: 'DELETE', url: '/test/sign-in-lockouts' }),
      await app.inject({ method: 'GET', url: '/test/anything?x=1' }),
    ];

    for (const answer of answers) {
      expect(answer.statusCode).toBe(404);
      expect(answer.headers['content-type']).toContain('application/problem+json');
      expect(readProblem(answer)).toMatchObject({ title: 'NotFound', status: 404 });
    }
  });
});
