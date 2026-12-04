// UC-4: POST /auth/registrations, /code and /confirm (AC-1 … AC-7) — the unconfirmed customer, the
// formats, one account per e-mail, the code's life, tries and replacement, and sign-in before and after.
import { sql } from 'kysely';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { EmailCodePurpose, EmailKind, UserStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import {
  buildRegistration,
  confirmRegistration,
  createUser,
  listSentEmails,
  postRegistration,
  readLatestCode,
  readProblem,
  readProblemFields,
  readSession,
  registerCustomer,
  postRegistrationCodeRequest,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';

const { failedSignIns: TRIES_LIMIT } = PRODUCT_CONFIG.security.lockout;
const { confirmationCodeDigits: CODE_DIGITS, password } = PRODUCT_CONFIG.accounts;
const MS_PER_MINUTE = 60_000;
const CODE_MINUTES = 15;
const SENT_AT = new Date(`${TODAY}T12:00:00Z`).getTime();

/** Sets the product's now to this many milliseconds after the e-mail was sent (the fixed clock's instant). */
async function setNowAfterSend(app: FastifyInstance, afterMs: number): Promise<void> {
  const response = await app.inject({
    method: 'PUT',
    url: '/test/clock',
    payload: { now: new Date(SENT_AT + afterMs).toISOString() },
  });
  expect(response.statusCode).toBe(200);
}

/** A code of the right shape that is not the given one. */
const buildOtherCode = (code: string): string =>
  (code === '0'.repeat(CODE_DIGITS) ? '1' : '0').repeat(CODE_DIGITS);

describe('POST /auth/registrations', () => {
  it('B-04 AC-1: creates an unconfirmed customer and mails a code of the configured digits', async () => {
    const app = await testApp();
    const body = buildRegistration();

    const response = await postRegistration(app, body);

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ email: body.email });
    const [mail, ...others] = await listSentEmails(app, body.email);
    expect(others).toHaveLength(0);
    expect(mail?.kind).toBe(EmailKind.RegistrationCode);
    expect(mail?.code).toMatch(new RegExp(`^\\d{${CODE_DIGITS}}$`));
    expect(mail?.text).toContain(mail?.code);
    const user = await openTestDb()
      .selectFrom('users')
      .selectAll()
      .where('email', '=', body.email)
      .executeTakeFirstOrThrow();
    expect(user).toMatchObject({
      role: Role.Customer,
      status: UserStatus.Active,
      first_name: 'Olena',
      last_name: 'Koval',
      email_confirmed_at: null,
    });
    // The password is stored as a hash, never as it was sent.
    expect(user.password_hash).not.toContain(body.password);
  });

  it('B-04 AC-1: the code is stored hashed, once, for the registration', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);

    const rows = await openTestDb()
      .selectFrom('email_codes')
      .selectAll()
      .where('email', '=', email)
      .execute();

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      purpose: EmailCodePurpose.Registration,
      failed_tries: 0,
      used_at: null,
    });
    expect(rows[0]?.code_hash).not.toContain(code);
  });

  it('B-04 AC-1: a body with a role is refused naming it, and nothing is created @BKG-AUTH-001', async () => {
    const app = await testApp();
    const body = buildRegistration({ role: Role.Admin });

    const response = await postRegistration(app, body);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['role']);
    expect(await listSentEmails(app, body.email)).toHaveLength(0);
    const users = await openTestDb()
      .selectFrom('users')
      .select('id')
      .where('email', '=', body.email)
      .execute();
    expect(users).toHaveLength(0);
  });

  it.each([
    ['guest@hotel', 'email'],
    ['@hotel.ua', 'email'],
  ])('B-04 AC-2: the e-mail %s is refused at its field @BKG-AUTH-002', async (email, field) => {
    const app = await testApp();

    const response = await postRegistration(app, buildRegistration({ email }));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual([field]);
  });

  it('B-04 AC-2: an e-mail longer than the limit is refused @BKG-AUTH-002', async () => {
    const app = await testApp();
    const email = `${'a'.repeat(PRODUCT_CONFIG.accounts.email.maxLength)}@hotel.ua`;

    const response = await postRegistration(app, buildRegistration({ email }));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
  });

  it.each([
    'password1',
    '12345678',
    'Ab#1',
    `Aa#1${'x'.repeat(password.maxLength)}`,
    'hotel#2026',
    'HOTEL#2026',
    'Hotel2026x',
    'Hotel#abcd',
  ])('B-04 AC-2: the password %s is refused at its field @BKG-AUTH-003', async weak => {
    const app = await testApp();

    const response = await postRegistration(app, buildRegistration({ password: weak }));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['password']);
  });

  it('B-04 AC-2: Hotel#2026 is accepted @BKG-AUTH-003', async () => {
    const app = await testApp();

    const response = await postRegistration(app, buildRegistration({ password: 'Hotel#2026' }));

    expect(response.statusCode).toBe(201);
  });

  it.each([
    ['firstName', 'O'],
    ['firstName', 'Olena1'],
    ['firstName', ' Olena'],
    ['lastName', '-Koval'],
    ['lastName', 'K'.repeat(PRODUCT_CONFIG.accounts.personName.maxLength + 1)],
  ])('B-04 AC-2: the %s "%s" is refused at its field', async (field, value) => {
    const app = await testApp();

    const response = await postRegistration(app, buildRegistration({ [field]: value }));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual([field]);
  });

  it('B-04 AC-2: every wrong field is named, a missing one too', async () => {
    const app = await testApp();

    const response = await postRegistration(app, {
      firstName: '1',
      email: 'guest@hotel',
      password: 'password1',
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email', 'firstName', 'lastName', 'password']);
  });

  it('B-04 AC-3: an e-mail that has an account is 409 at email, also in another letter case @BKG-AUTH-002', async () => {
    const app = await testApp();
    const existing = await createUser(app, { role: Role.Customer, email: 'Taken.Guest@hotel.ua' });

    const response = await postRegistration(
      app,
      buildRegistration({ email: 'taken.GUEST@hotel.ua' })
    );

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).errors?.map(error => error.field)).toEqual(['email']);
    expect(await listSentEmails(app, existing.email)).toHaveLength(0);
  });

  it('B-04 AC-3: an unconfirmed registration holds its e-mail too', async () => {
    const app = await testApp();
    const { email } = await registerCustomer(app);

    const response = await postRegistration(app, buildRegistration({ email: email.toUpperCase() }));

    expect(response.statusCode).toBe(409);
    expect(await listSentEmails(app, email)).toHaveLength(1);
  });

  it('B-04 AC-3: of two registrations of one e-mail at once exactly one is accepted', async () => {
    const app = await testApp();
    const email = buildRegistration().email;
    const db = openTestDb();

    // The unique index on lower(email) decides, whichever request reaches it first.
    const answers = await Promise.all([
      postRegistration(app, buildRegistration({ email })),
      postRegistration(app, buildRegistration({ email: email.toUpperCase() })),
      postRegistration(app, buildRegistration({ email })),
    ]);

    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 409, 409]);
    const users = await db
      .selectFrom('users')
      .select('id')
      .where(sql<string>`lower(email)`, '=', email.toLowerCase())
      .execute();
    expect(users).toHaveLength(1);
    expect(await listSentEmails(app, email)).toHaveLength(1);
  });
});

describe('POST /auth/registrations/confirm', () => {
  it('B-04 AC-4: the right code confirms the e-mail and returns a session @BKG-AUTH-002', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);

    const response = await confirmRegistration(app, email, code);

    expect(response.statusCode).toBe(200);
    const session = readSession(response);
    expect(session.user).toMatchObject({
      role: Role.Customer,
      firstName: 'Olena',
      lastName: 'Koval',
      email,
    });
    const user = await openTestDb()
      .selectFrom('users')
      .select('email_confirmed_at')
      .where('id', '=', session.user.id)
      .executeTakeFirstOrThrow();
    expect(user.email_confirmed_at).toEqual(new Date(SENT_AT));
    const signOut = await app.inject({
      method: 'POST',
      url: '/auth/sign-out',
      headers: { authorization: `Bearer ${session.accessToken}` },
    });
    expect(signOut.statusCode).toBe(204);
  });

  it('B-04 AC-4: the e-mail is found whatever its letter case', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);

    const response = await confirmRegistration(app, email.toUpperCase(), code);

    expect(response.statusCode).toBe(200);
  });

  it('B-04 AC-4: a wrong code is 422 at code and confirms nothing', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);

    const response = await confirmRegistration(app, email, buildOtherCode(code));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
    expect((await signIn(app, { email, password: 'Hotel#2026' })).statusCode).toBe(403);
  });

  it('B-04 AC-4: a code of another shape is 422 at code', async () => {
    const app = await testApp();
    const { email } = await registerCustomer(app);

    for (const code of ['12345', '1234567', 'abcdef', '']) {
      const response = await confirmRegistration(app, email, code);
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['code']);
    }
  });

  it('B-04 AC-4: a used code is 422 at code', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    expect((await confirmRegistration(app, email, code)).statusCode).toBe(200);

    const again = await confirmRegistration(app, email, code);

    expect(again.statusCode).toBe(422);
    expect(readProblemFields(again)).toEqual(['code']);
  });

  it('B-04 AC-4: an e-mail without an account is answered like a wrong code', async () => {
    const app = await testApp();

    const response = await confirmRegistration(app, buildRegistration().email, '123456');

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
  });

  it('B-04 AC-4: a code is valid for 15 minutes of the product clock and not a second longer', async () => {
    const app = await testApp();
    const last = await registerCustomer(app);
    const late = await registerCustomer(app);

    await setNowAfterSend(app, CODE_MINUTES * MS_PER_MINUTE);
    const onTime = await confirmRegistration(app, last.email, last.code);
    await setNowAfterSend(app, CODE_MINUTES * MS_PER_MINUTE + 1000);
    const tooLate = await confirmRegistration(app, late.email, late.code);

    expect(onTime.statusCode).toBe(200);
    expect(tooLate.statusCode).toBe(422);
    expect(readProblemFields(tooLate)).toEqual(['code']);
  });

  it('B-04 AC-4: an account that is not ACTIVE cannot be confirmed into a session', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    await openTestDb()
      .updateTable('users')
      .set({ status: UserStatus.Blocked })
      .where('email', '=', email)
      .execute();

    const response = await confirmRegistration(app, email, code);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
  });

  it('B-04 AC-4: of two confirmations with the right code at once exactly one succeeds', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    const db = openTestDb();

    // The code's row is locked by the first: the second finds it used, whichever arrives first.
    const answers = await Promise.all([
      confirmRegistration(app, email, code),
      confirmRegistration(app, email, code),
      confirmRegistration(app, email, code),
    ]);

    expect(answers.map(answer => answer.statusCode).sort()).toEqual([200, 422, 422]);
    const sessions = await db
      .selectFrom('sessions')
      .select('id')
      .where('user_id', '=', db.selectFrom('users').select('id').where('email', '=', email))
      .execute();
    expect(sessions).toHaveLength(1);
  });

  it('B-04 AC-5: after the limit of wrong tries the right code is 422 until a new one is asked for', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    const wrong = buildOtherCode(code);
    for (let attempt = 0; attempt < TRIES_LIMIT; attempt++)
      expect((await confirmRegistration(app, email, wrong)).statusCode).toBe(422);

    const right = await confirmRegistration(app, email, code);
    const resent = await postRegistrationCodeRequest(app, email);
    const renewed = await confirmRegistration(app, email, await readLatestCode(app, email));

    expect(right.statusCode).toBe(422);
    expect(readProblemFields(right)).toEqual(['code']);
    expect(resent.statusCode).toBe(204);
    expect(renewed.statusCode).toBe(200);
  });

  it('B-04 AC-5: one wrong try fewer than the limit still lets the right code in', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    for (let attempt = 0; attempt < TRIES_LIMIT - 1; attempt++)
      await confirmRegistration(app, email, buildOtherCode(code));

    const response = await confirmRegistration(app, email, code);

    expect(response.statusCode).toBe(200);
  });

  it('B-04 AC-5: wrong tries at once are counted up to the limit and no further', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    const db = openTestDb();
    const wrong = buildOtherCode(code);

    // The code's row is locked: each try sees the count of the one before, so a burst cannot try more than the limit.
    const answers = await Promise.all(
      Array.from({ length: TRIES_LIMIT + 4 }, () => confirmRegistration(app, email, wrong))
    );

    expect(answers.every(answer => answer.statusCode === 422)).toBe(true);
    const stored = await db
      .selectFrom('email_codes')
      .select('failed_tries')
      .where('email', '=', email)
      .executeTakeFirstOrThrow();
    expect(stored.failed_tries).toBe(TRIES_LIMIT);
    expect((await confirmRegistration(app, email, code)).statusCode).toBe(422);
  });
});

describe('POST /auth/registrations/code', () => {
  it('B-04 AC-6: sends a new code and the earlier one is 422', async () => {
    const app = await testApp();
    const { email, code: earlier } = await registerCustomer(app);

    const response = await postRegistrationCodeRequest(app, email);

    expect(response.statusCode).toBe(204);
    const mails = await listSentEmails(app, email);
    expect(mails).toHaveLength(2);
    const fresh = await readLatestCode(app, email);
    const old = await confirmRegistration(app, email, earlier);
    expect(old.statusCode).toBe(422);
    expect(readProblemFields(old)).toEqual(['code']);
    expect((await confirmRegistration(app, email, fresh)).statusCode).toBe(200);
  });

  it('B-04 AC-6: a new code starts with no wrong tries and unused', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    await confirmRegistration(app, email, buildOtherCode(code));
    await postRegistrationCodeRequest(app, email);
    const db = openTestDb();

    const rows = await db
      .selectFrom('email_codes')
      .selectAll()
      .where('email', '=', email)
      .execute();

    expect(rows).toHaveLength(1);
    expect(rows[0]?.failed_tries).toBe(0);
    expect(rows[0]?.used_at).toBeNull();
  });

  it('B-04 AC-6: the answer is the same for an unknown e-mail and sends nothing', async () => {
    const app = await testApp();
    const email = buildRegistration().email;

    const response = await postRegistrationCodeRequest(app, email);

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect(await listSentEmails(app, email)).toHaveLength(0);
  });

  it('B-04 AC-6: an account whose e-mail is confirmed gets no code and the same answer', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });

    const response = await postRegistrationCodeRequest(app, user.email);

    expect(response.statusCode).toBe(204);
    expect(await listSentEmails(app, user.email)).toHaveLength(0);
  });

  it('B-04 AC-6: a malformed e-mail is 422 at email @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await postRegistrationCodeRequest(app, 'guest@hotel');

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
  });

  it('B-04 AC-6: new codes asked for at once leave one valid code, the last stored', async () => {
    const app = await testApp();
    const { email } = await registerCustomer(app);
    const db = openTestDb();

    const answers = await Promise.all([
      postRegistrationCodeRequest(app, email),
      postRegistrationCodeRequest(app, email),
      postRegistrationCodeRequest(app, email),
    ]);

    expect(answers.every(answer => answer.statusCode === 204)).toBe(true);
    const rows = await db
      .selectFrom('email_codes')
      .select('id')
      .where('email', '=', email)
      .execute();
    expect(rows).toHaveLength(1);
    expect(await listSentEmails(app, email)).toHaveLength(4);
  });
});

describe('sign-in of a registered customer', () => {
  it('B-04 AC-7: before the confirmation sign-in is 403 and after it 200', async () => {
    const app = await testApp();
    const { email, password: chosen, code } = await registerCustomer(app);

    const before = await signIn(app, { email, password: chosen });
    await confirmRegistration(app, email, code);
    const after = await signIn(app, { email, password: chosen });

    expect(before.statusCode).toBe(403);
    expect(after.statusCode).toBe(200);
    expect(readSession(after).user.email).toBe(email);
  });
});

describe('a mailer that is not recording', () => {
  it('B-04 AC-1: without test support nothing is kept and the registration still works', async () => {
    const app = await testApp({ enableTestSupport: false });
    const body = buildRegistration();

    const response = await postRegistration(app, body);

    expect(response.statusCode).toBe(201);
    const kept = await openTestDb()
      .selectFrom('sent_emails')
      .select('id')
      .where('recipient', '=', body.email)
      .execute();
    expect(kept).toHaveLength(0);
  });
});
