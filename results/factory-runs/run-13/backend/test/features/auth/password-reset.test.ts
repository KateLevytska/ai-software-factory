// UC-6: POST /auth/password-resets and /confirm (AC-1 … AC-4) — the silent request, the code, the new
// password, the sessions it ends and the status it leaves.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { EmailKind, UserStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createUser,
  listSentEmails,
  readProblemFields,
  readLatestCode,
  readSession,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';

const { confirmationCodeDigits: CODE_DIGITS } = PRODUCT_CONFIG.accounts;
const NEW_PASSWORD = 'Brand#New2027';
const MS_PER_MINUTE = 60_000;
const CODE_MINUTES = 15;
const SENT_AT = new Date(`${TODAY}T12:00:00Z`).getTime();

const postResetRequest = (app: FastifyInstance, email: string) =>
  app.inject({ method: 'POST', url: '/auth/password-resets', payload: { email } });

const confirmReset = (app: FastifyInstance, body: Record<string, unknown>) =>
  app.inject({ method: 'POST', url: '/auth/password-resets/confirm', payload: body });

const buildOtherCode = (code: string): string =>
  (code === '0'.repeat(CODE_DIGITS) ? '1' : '0').repeat(CODE_DIGITS);

describe('POST /auth/password-resets', () => {
  it('B-05 AC-1: the same 204 with and without an account; a code is mailed only to an account', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    const unknown = `qa-nobody-${Date.now()}@qa.example.com`;

    const known = await postResetRequest(app, user.email);
    const missing = await postResetRequest(app, unknown);

    expect(known.statusCode).toBe(204);
    expect(missing.statusCode).toBe(204);
    expect(known.body).toBe(missing.body);
    const [mail] = await listSentEmails(app, user.email);
    expect(mail?.kind).toBe(EmailKind.ResetCode);
    expect(mail?.code).toMatch(new RegExp(`^\\d{${CODE_DIGITS}}$`));
    expect(await listSentEmails(app, unknown)).toHaveLength(0);
  });

  it('B-05 AC-1: a malformed e-mail is 422 at the field email @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await postResetRequest(app, 'guest@hotel');

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
  });
});

describe('POST /auth/password-resets/confirm', () => {
  it('B-05 AC-2: the right code sets the password: the new one signs in, the former is 401, earlier sessions are 401', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    const session = readSession(await signIn(app, user)).accessToken;
    await postResetRequest(app, user.email);
    const code = await readLatestCode(app, user.email);

    const response = await confirmReset(app, { email: user.email, code, password: NEW_PASSWORD });

    expect(response.statusCode).toBe(204);
    expect((await signIn(app, { email: user.email, password: NEW_PASSWORD })).statusCode).toBe(200);
    expect((await signIn(app, user)).statusCode).toBe(401);
    const me = await app.inject({
      method: 'POST',
      url: '/auth/sign-out',
      headers: bearer({ accessToken: session }),
    });
    expect(me.statusCode).toBe(401);
  });

  it('B-05 AC-2: a code is used once, and two requests at once reset once', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    await postResetRequest(app, user.email);
    const code = await readLatestCode(app, user.email);
    const send = (password: string) => confirmReset(app, { email: user.email, code, password });

    const codes = (await Promise.all([send(NEW_PASSWORD), send('Other#Pass2027')]))
      .map(response => response.statusCode)
      .sort();

    expect(codes).toEqual([204, 422]);
    const again = await send('Third#Pass2027');
    expect(again.statusCode).toBe(422);
  });

  it('B-05 AC-3: a wrong code is 422 at the field code and changes nothing', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    await postResetRequest(app, user.email);
    const code = await readLatestCode(app, user.email);

    const response = await confirmReset(app, {
      email: user.email,
      code: buildOtherCode(code),
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
    expect((await signIn(app, user)).statusCode).toBe(200);
  });

  it('B-05 AC-3: an unknown e-mail is answered like a wrong code', async () => {
    const app = await testApp();

    const response = await confirmReset(app, {
      email: 'qa-nobody@qa.example.com',
      code: '1'.repeat(CODE_DIGITS),
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
  });

  it('B-05 AC-3: a replaced code is 422 at the field code', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    await postResetRequest(app, user.email);
    const first = await readLatestCode(app, user.email);
    await postResetRequest(app, user.email);
    const second = await readLatestCode(app, user.email);

    const response = await confirmReset(app, {
      email: user.email,
      code: first,
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
    const fresh = await confirmReset(app, {
      email: user.email,
      code: second,
      password: NEW_PASSWORD,
    });
    expect(fresh.statusCode).toBe(204);
  });

  it('B-05 AC-3: an expired code is 422 at the field code, a code at the limit is valid', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    await postResetRequest(app, user.email);
    const code = await readLatestCode(app, user.email);
    const setNow = (afterMs: number) =>
      app.inject({
        method: 'PUT',
        url: '/test/clock',
        payload: { now: new Date(SENT_AT + afterMs).toISOString() },
      });
    await setNow(CODE_MINUTES * MS_PER_MINUTE + 1);

    const response = await confirmReset(app, { email: user.email, code, password: NEW_PASSWORD });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
    await setNow(CODE_MINUTES * MS_PER_MINUTE);
    const atLimit = await confirmReset(app, { email: user.email, code, password: NEW_PASSWORD });
    expect(atLimit.statusCode).toBe(204);
  });

  it.each(['password1', '12345678', 'Hotel#2026'.repeat(3)])(
    'B-05 AC-3: the password %s is 422 at the field password @BKG-AUTH-003',
    async weak => {
      const app = await testApp();
      const user = await createUser(app, { role: Role.Customer });
      await postResetRequest(app, user.email);
      const code = await readLatestCode(app, user.email);

      const response = await confirmReset(app, { email: user.email, code, password: weak });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['password']);
    }
  );

  it('B-05 AC-3: a malformed e-mail is 422 at the field email @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await confirmReset(app, {
      email: 'guest@hotel',
      code: '1'.repeat(CODE_DIGITS),
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
  });

  it.each([UserStatus.Blocked, UserStatus.Archived])(
    'B-05 AC-4: a %s account is 401 at sign-in after a reset',
    async status => {
      const app = await testApp();
      const user = await createUser(app, { role: Role.Receptionist, status });
      await postResetRequest(app, user.email);
      const code = await readLatestCode(app, user.email);

      await confirmReset(app, { email: user.email, code, password: NEW_PASSWORD });

      const answer = await signIn(app, { email: user.email, password: NEW_PASSWORD });
      expect(answer.statusCode).toBe(401);
    }
  );
});
