// B-08 AC-1 … AC-4: POST /me/email-change and /me/email-change/confirm — a code to the new e-mail,
// the change with it, the refusals and the session.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { EmailKind } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  listSentEmails,
  readProblem,
  readProblemFields,
  readLatestCode,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { createUniqueEmail } from '../../support/db.ts';

const { confirmationCodeDigits: CODE_DIGITS } = PRODUCT_CONFIG.accounts;
const MS_PER_MINUTE = 60_000;
const CODE_MINUTES = 15;
const SENT_AT = new Date(`${TODAY}T12:00:00Z`).getTime();

type Headers = Record<string, string>;

const postEmailChange = (app: FastifyInstance, headers: Headers, payload: unknown) =>
  app.inject({
    method: 'POST',
    url: '/me/email-change',
    headers,
    payload: payload as Record<string, unknown>,
  });

const confirmChange = (app: FastifyInstance, headers: Headers, payload: unknown) =>
  app.inject({
    method: 'POST',
    url: '/me/email-change/confirm',
    headers,
    payload: payload as Record<string, unknown>,
  });

const readOwnEmail = async (app: FastifyInstance, headers: Headers): Promise<string> =>
  (await app.inject({ method: 'GET', url: '/me', headers })).json<{ email: string }>().email;

const buildOtherCode = (code: string): string =>
  (code === '0'.repeat(CODE_DIGITS) ? '1' : '0').repeat(CODE_DIGITS);

describe('POST /me/email-change', () => {
  it('B-08 AC-1: a code is mailed to the new e-mail only and the profile keeps the former one @BKG-AUTH-001', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const newEmail = createUniqueEmail();

    const response = await postEmailChange(app, bearer(user.session), { email: newEmail });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    const [mail] = await listSentEmails(app, newEmail);
    expect(mail?.kind).toBe(EmailKind.EmailChangeCode);
    expect(mail?.code).toMatch(new RegExp(`^\\d{${CODE_DIGITS}}$`));
    expect(await readOwnEmail(app, bearer(user.session))).toBe(user.email);
    expect(await listSentEmails(app, user.email)).toHaveLength(0);
  });

  it('B-08 AC-1: a repeated request replaces the code: the earlier one is refused, the later one changes the e-mail', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Receptionist);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const first = await readLatestCode(app, newEmail);
    await postEmailChange(app, headers, { email: newEmail });
    const second = await readLatestCode(app, newEmail);
    expect(second).not.toBe(first);

    const replaced = await confirmChange(app, headers, { code: first });
    const accepted = await confirmChange(app, headers, { code: second });

    expect(replaced.statusCode).toBe(422);
    expect(readProblemFields(replaced)).toEqual(['code']);
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json<{ email: string }>().email).toBe(newEmail);
  });

  it('B-08 AC-3: a malformed e-mail is 422 at the field email and sends nothing @BKG-AUTH-002', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await postEmailChange(app, bearer(user.session), { email: 'guest@hotel' });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email']);
    expect(await listSentEmails(app, 'guest@hotel')).toHaveLength(0);
  });

  it('B-08 AC-3: an e-mail that has an account is 409 at the field email, whatever its letter case @BKG-AUTH-002', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const taken = await createUser(app, { role: Role.Customer });

    const response = await postEmailChange(app, bearer(user.session), {
      email: taken.email.toUpperCase(),
    });

    expect(response.statusCode).toBe(409);
    expect(readProblemFields(response)).toEqual(['email']);
    expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
    expect(await listSentEmails(app, taken.email)).toHaveLength(0);
  });

  it('B-08 AC-3: the own e-mail is an e-mail that has an account: 409', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await postEmailChange(app, bearer(user.session), { email: user.email });

    expect(response.statusCode).toBe(409);
  });

  it('B-08 AC-4: without a session or with a token that is not one, the request is 401', async () => {
    const app = await testApp();

    const anonymous = await postEmailChange(app, {}, { email: createUniqueEmail() });
    const forged = await postEmailChange(
      app,
      { authorization: 'Bearer not-a-token' },
      { email: createUniqueEmail() }
    );

    expect(anonymous.statusCode).toBe(401);
    expect(forged.statusCode).toBe(401);
  });
});

describe('POST /me/email-change/confirm', () => {
  it('B-08 AC-2: the right code changes the e-mail: the new one signs in, the former one is 401, the e-mail is confirmed @BKG-AUTH-001', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });

    const response = await confirmChange(app, headers, {
      code: await readLatestCode(app, newEmail),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: user.id, email: newEmail, emailConfirmed: true });
    expect(await readOwnEmail(app, headers)).toBe(newEmail);
    expect((await signIn(app, { email: newEmail, password: user.password })).statusCode).toBe(200);
    expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
      401
    );
  });

  it('B-08 AC-2: a code is used once: the second use is 422 at the field code', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);
    await confirmChange(app, headers, { code });

    const again = await confirmChange(app, headers, { code });

    expect(again.statusCode).toBe(422);
    expect(readProblemFields(again)).toEqual(['code']);
  });

  it('B-08 AC-2: a wrong code is 422 at the field code and the e-mail stays; without a request any code is wrong', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    const noRequest = await confirmChange(app, headers, { code: '1'.repeat(CODE_DIGITS) });
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);

    const wrong = await confirmChange(app, headers, { code: buildOtherCode(code) });

    expect(noRequest.statusCode).toBe(422);
    expect(readProblemFields(noRequest)).toEqual(['code']);
    expect(wrong.statusCode).toBe(422);
    expect(readProblemFields(wrong)).toEqual(['code']);
    expect(await readOwnEmail(app, headers)).toBe(user.email);
  });

  it('B-08 AC-2: a code of the wrong shape is 422 at the field code', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await confirmChange(app, bearer(user.session), { code: '12ab' });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['code']);
  });

  it('B-08 AC-2: an expired code is 422 at the field code, a code at the limit is valid', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);
    const setNow = (afterMs: number) =>
      app.inject({
        method: 'PUT',
        url: '/test/clock',
        payload: { now: new Date(SENT_AT + afterMs).toISOString() },
      });
    await setNow(CODE_MINUTES * MS_PER_MINUTE + 1);

    const expired = await confirmChange(app, headers, { code });

    expect(expired.statusCode).toBe(422);
    expect(readProblemFields(expired)).toEqual(['code']);
    await setNow(CODE_MINUTES * MS_PER_MINUTE);
    expect((await confirmChange(app, headers, { code })).statusCode).toBe(200);
  });

  it('B-08 AC-2: the limit of wrong tries refuses even the right code', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);
    for (let attempt = 0; attempt < PRODUCT_CONFIG.security.lockout.failedSignIns; attempt++)
      await confirmChange(app, headers, { code: buildOtherCode(code) });

    const response = await confirmChange(app, headers, { code });

    expect(response.statusCode).toBe(422);
    expect(await readOwnEmail(app, headers)).toBe(user.email);
  });

  it('B-08 AC-3: an e-mail that got an account between the request and the code is 409 at the field email, the account is unchanged @BKG-AUTH-002', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);
    await createUser(app, { role: Role.Customer, email: newEmail });

    const response = await confirmChange(app, headers, { code });

    expect(response.statusCode).toBe(409);
    expect(readProblemFields(response)).toEqual(['email']);
    expect(await readOwnEmail(app, headers)).toBe(user.email);
  });

  it('B-08 AC-3: two accounts that asked for the same new e-mail and use their codes at once: one changes, the other is 409 @BKG-AUTH-002', async () => {
    const app = await testApp();
    const first = await createSignedInUser(app, Role.Customer);
    const second = await createSignedInUser(app, Role.Customer);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, bearer(first.session), { email: newEmail });
    await postEmailChange(app, bearer(second.session), { email: newEmail });
    // Newest first: the second account's code, then the first's.
    const [secondMail, firstMail] = await listSentEmails(app, newEmail);

    const responses = await Promise.all([
      confirmChange(app, bearer(first.session), { code: firstMail?.code }),
      confirmChange(app, bearer(second.session), { code: secondMail?.code }),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([200, 409]);
    const owners = await Promise.all(
      [first, second].map(user => signIn(app, { email: newEmail, password: user.password }))
    );
    expect(owners.map(response => response.statusCode).sort()).toEqual([200, 401]);
  });

  it('B-08 AC-2: the same code sent twice at once changes the e-mail once: one 200, one 422 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, headers, { email: newEmail });
    const code = await readLatestCode(app, newEmail);

    const responses = await Promise.all([
      confirmChange(app, headers, { code }),
      confirmChange(app, headers, { code }),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([200, 422]);
    expect(await readOwnEmail(app, headers)).toBe(newEmail);
  });

  it('B-08 AC-2: a code asked for by one account does not change another account’s e-mail @BKG-AUTH-001', async () => {
    const app = await testApp();
    const owner = await createSignedInUser(app, Role.Customer);
    const other = await createSignedInUser(app, Role.Customer);
    const newEmail = createUniqueEmail();
    await postEmailChange(app, bearer(owner.session), { email: newEmail });
    const code = await readLatestCode(app, newEmail);

    const response = await confirmChange(app, bearer(other.session), { code });

    expect(response.statusCode).toBe(422);
    expect(await readOwnEmail(app, bearer(other.session))).toBe(other.email);
    expect(await readOwnEmail(app, bearer(owner.session))).toBe(owner.email);
  });

  it('B-08 AC-4: without a session the confirmation is 401', async () => {
    const app = await testApp();

    const anonymous = await confirmChange(app, {}, { code: '1'.repeat(CODE_DIGITS) });

    expect(anonymous.statusCode).toBe(401);
  });
});

describe('the browser calls /me/email-change', () => {
  it('B-08 AC-1: the preflight of the POST with a token is allowed for the configured origin only', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;
    const sendPreflight = (origin: string) =>
      app.inject({
        method: 'OPTIONS',
        url: '/me/email-change',
        headers: {
          origin,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'authorization,content-type',
        },
      });

    const allowed = await sendPreflight(corsOrigin);
    const refused = await sendPreflight('https://evil.example.com');

    expect(allowed.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(allowed.headers['access-control-allow-methods']).toContain('POST');
    expect(refused.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(refused.headers['access-control-allow-origin']).not.toBe('https://evil.example.com');
  });
});
