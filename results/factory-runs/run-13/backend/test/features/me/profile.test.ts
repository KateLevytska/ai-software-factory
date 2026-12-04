// B-07 AC-1, AC-2: GET /me and PUT /me — the own profile and its save.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  readProblemFields,
  testApp,
} from '../../support/app.ts';

const PHONE = '+380501234567';
const ROLES = Object.values(Role);

const getProfile = (app: FastifyInstance, headers: Record<string, string> = {}) =>
  app.inject({ method: 'GET', url: '/me', headers });

const putProfile = (app: FastifyInstance, headers: Record<string, string>, payload: unknown) =>
  app.inject({ method: 'PUT', url: '/me', headers, payload: payload as Record<string, unknown> });

describe('GET /me', () => {
  for (const role of ROLES) {
    it(`B-07 AC-1: a ${role} reads their own names, role, e-mail, confirmation, phone and no photo @BKG-AUTH-001`, async () => {
      const app = await testApp();
      const user = await createUser(app, {
        role,
        firstName: 'Ірина',
        lastName: "O'Neil-Коваль",
        phone: PHONE,
      });
      const other = await createSignedInUser(app, role);

      const response = await getProfile(app, bearer(user.session!));

      expect(response.statusCode).toBe(200);
      // Exactly the contract's Profile: no password hash, no photo before one is added.
      expect(response.json()).toEqual({
        id: user.id,
        role,
        firstName: 'Ірина',
        lastName: "O'Neil-Коваль",
        email: user.email,
        emailConfirmed: true,
        phone: PHONE,
      });
      // Another account's session reads its own profile, never this one.
      const others = await getProfile(app, bearer(other.session));
      expect(others.json<{ id: string }>().id).toBe(other.id);
    });
  }

  it('B-07 AC-1: an account whose e-mail is not confirmed says so, and a missing phone is null', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const confirmed = await getProfile(app, headers);

    // The test support gives no session to an unconfirmed account, so the confirmation of this
    // signed-in one is taken back in its stored row.
    await app.deps.db
      .updateTable('users')
      .set({ email_confirmed_at: null })
      .where('id', '=', user.id)
      .execute();
    const unconfirmed = await getProfile(app, headers);

    expect(confirmed.json<{ emailConfirmed: boolean }>().emailConfirmed).toBe(true);
    expect(unconfirmed.statusCode).toBe(200);
    expect(unconfirmed.json<{ emailConfirmed: boolean; phone: unknown }>()).toMatchObject({
      emailConfirmed: false,
      phone: null,
    });
  });

  it('B-07 AC-1: without a session, or with a token that is not valid, the answer is 401', async () => {
    const app = await testApp();

    const anonymous = await getProfile(app);
    const forged = await getProfile(app, { authorization: 'Bearer not-a-token' });

    expect(anonymous.statusCode).toBe(401);
    expect(forged.statusCode).toBe(401);
    expect(anonymous.headers['content-type']).toContain('application/problem+json');
  });
});

describe('PUT /me', () => {
  it('B-07 AC-2: the first name, the last name and the phone are saved together and read back', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Receptionist);
    const headers = bearer(user.session);

    const saved = await putProfile(app, headers, {
      firstName: 'Олена',
      lastName: 'Мельник',
      phone: PHONE,
    });
    const read = await getProfile(app, headers);

    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({
      id: user.id,
      role: Role.Receptionist,
      firstName: 'Олена',
      lastName: 'Мельник',
      phone: PHONE,
    });
    expect(read.json()).toEqual(saved.json());
  });

  it('B-07 AC-2: a phone of null removes the phone', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer, phone: PHONE });
    const headers = bearer(user.session!);

    const saved = await putProfile(app, headers, {
      firstName: 'Anna',
      lastName: 'Bondar',
      phone: null,
    });

    expect(saved.statusCode).toBe(200);
    expect(saved.json<{ phone: unknown }>().phone).toBeNull();
    expect((await getProfile(app, headers)).json<{ phone: unknown }>().phone).toBeNull();
  });

  const refused: [string, Record<string, unknown>, string[]][] = [
    ['a first name of one letter', { firstName: 'A' }, ['firstName']],
    ['a first name with a digit', { firstName: 'Anna2' }, ['firstName']],
    ['a last name with a space at its end', { lastName: 'Bondar ' }, ['lastName']],
    ['a last name over the limit', { lastName: 'B'.repeat(51) }, ['lastName']],
    ['a phone without the country code', { phone: '0501234567' }, ['phone']],
    ['an empty phone', { phone: '' }, ['phone']],
    [
      'a bad name and a bad phone, each named',
      { firstName: '12', phone: '123' },
      ['firstName', 'phone'],
    ],
  ];
  for (const [title, change, fields] of refused) {
    it(`B-07 AC-2: ${title} is 422 naming ${fields.join(' and ')}, and nothing is saved`, async () => {
      const app = await testApp();
      const user = await createUser(app, {
        role: Role.Customer,
        firstName: 'Petro',
        lastName: 'Shevchenko',
        phone: PHONE,
      });
      const headers = bearer(user.session!);
      const before = (await getProfile(app, headers)).json<Record<string, unknown>>();

      const response = await putProfile(app, headers, {
        firstName: 'Nova',
        lastName: 'Imya',
        phone: '+380671112233',
        ...change,
      });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(fields);
      // The valid fields of the same request are not saved either.
      expect((await getProfile(app, headers)).json()).toEqual(before);
    });
  }

  it('B-07 AC-2: a field missing, a field the contract does not have and a role are 422 naming them', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const missing = await putProfile(app, bearer(user.session), { firstName: 'Anna' });
    const extra = await putProfile(app, bearer(user.session), {
      firstName: 'Anna',
      lastName: 'Bondar',
      phone: null,
      role: Role.Admin,
    });

    expect(missing.statusCode).toBe(422);
    expect(readProblemFields(missing)).toEqual(['lastName', 'phone']);
    expect(extra.statusCode).toBe(422);
    expect(readProblemFields(extra)).toEqual(['role']);
    expect((await getProfile(app, bearer(user.session))).json<{ role: Role }>().role).toBe(
      Role.Customer
    );
  });

  it('B-07 AC-1: a save changes only the own account; without a session it is 401', async () => {
    const app = await testApp();
    const mine = await createSignedInUser(app, Role.Customer);
    const theirs = await createSignedInUser(app, Role.Customer);
    const body = { firstName: 'Anna', lastName: 'Bondar', phone: PHONE };

    const anonymous = await putProfile(app, {}, body);
    await putProfile(app, bearer(mine.session), body);
    const untouched = await getProfile(app, bearer(theirs.session));

    expect(anonymous.statusCode).toBe(401);
    expect(untouched.json()).toMatchObject({ firstName: 'QA', lastName: 'User', phone: null });
  });

  it('B-07 AC-2: the browser may send PUT /me, /me/photo and /me/password from the web origin only', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;
    const sendPreflight = (origin: string, url: string) =>
      app.inject({
        method: 'OPTIONS',
        url,
        headers: {
          origin,
          'access-control-request-method': 'PUT',
          'access-control-request-headers': 'authorization,content-type',
        },
      });

    for (const url of ['/me', '/me/photo', '/me/password']) {
      const allowed = await sendPreflight(corsOrigin, url);
      const foreign = await sendPreflight('https://evil.example.com', url);

      expect(allowed.headers['access-control-allow-origin']).toBe(corsOrigin);
      expect(allowed.headers['access-control-allow-methods']).toContain('PUT');
      // The one configured origin is all the API ever names: the browser refuses any other.
      expect(foreign.headers['access-control-allow-origin']).toBe(corsOrigin);
    }
  });
});
