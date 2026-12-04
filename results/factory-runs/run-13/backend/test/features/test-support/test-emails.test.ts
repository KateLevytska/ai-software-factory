// B-04 AC-1: GET /test/emails — what the stub mailer wrote to an address, newest first, in pages.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { EmailKind } from '../../../src/core/db-schema.ts';
import { createStubMailer } from '../../../src/core/mailer.ts';
import {
  buildRegistration,
  listSentEmails,
  readProblemFields,
  registerCustomer,
  postRegistrationCodeRequest,
  testApp,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';

const readPage = async (app: Awaited<ReturnType<typeof testApp>>, query: Record<string, string>) =>
  app.inject({ method: 'GET', url: '/test/emails', query });

describe('GET /test/emails', () => {
  it('B-04 AC-1: lists the e-mails of an address newest first with their kind, subject, text and code', async () => {
    const app = await testApp();
    const { email, code } = await registerCustomer(app);
    await postRegistrationCodeRequest(app, email);

    const response = await readPage(app, { to: email });

    expect(response.statusCode).toBe(200);
    const page = response.json<{
      items: Array<Record<string, unknown>>;
      total: number;
      page: number;
      size: number;
    }>();
    expect(page).toMatchObject({ total: 2, page: 0, size: 100 });
    expect(page.items[1]).toMatchObject({ to: email, kind: EmailKind.RegistrationCode, code });
    expect(page.items[0]?.['code']).not.toBe(undefined);
    expect(page.items[0]?.['createdAt']).toEqual(expect.any(String));
    expect(Date.parse(String(page.items[0]?.['createdAt']))).toBeGreaterThanOrEqual(
      Date.parse(String(page.items[1]?.['createdAt']))
    );
    expect(page.items[0]).toHaveProperty('subject');
    expect(page.items[0]).toHaveProperty('text');
    expect(page.items[0]).not.toHaveProperty('bookingId');
  });

  it('B-04 AC-1: the address is found whatever its letter case, and another address’s e-mails are not listed', async () => {
    const app = await testApp();
    const mine = await registerCustomer(app);
    const other = await registerCustomer(app);

    const found = await listSentEmails(app, mine.email.toUpperCase());

    expect(found.map(mail => mail.code)).toEqual([mine.code]);
    expect(found.map(mail => mail.code)).not.toContain(other.code);
    expect(await listSentEmails(app, buildRegistration().email)).toEqual([]);
  });

  it('B-04 AC-1: pages are numbered from 0, sized by size, and the total counts them all', async () => {
    const app = await testApp();
    const { email } = await registerCustomer(app);
    await postRegistrationCodeRequest(app, email);
    await postRegistrationCodeRequest(app, email);

    const first = (await readPage(app, { to: email, page: '0', size: '2' })).json<{
      items: unknown[];
      total: number;
    }>();
    const second = (await readPage(app, { to: email, page: '1', size: '2' })).json<{
      items: unknown[];
      total: number;
      page: number;
    }>();
    const beyond = (await readPage(app, { to: email, page: '5', size: '2' })).json<{
      items: unknown[];
      total: number;
    }>();

    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(1);
    expect(second.page).toBe(1);
    expect([first.total, second.total, beyond.total]).toEqual([3, 3, 3]);
    expect(beyond.items).toEqual([]);
  });

  it('B-04 AC-1: an e-mail of a booking says which, one without a code has none', async () => {
    const app = await testApp();
    const to = buildRegistration().email;
    const bookingId = randomUUID();
    await openTestDb()
      .insertInto('sent_emails')
      .values({
        recipient: to,
        kind: EmailKind.Notification,
        subject: 'Confirmed',
        body: 'Your stay is confirmed.',
        booking_id: bookingId,
      })
      .execute();

    const [mail] = await listSentEmails(app, to);

    expect(mail).toMatchObject({ kind: EmailKind.Notification, bookingId });
    expect(mail).not.toHaveProperty('code');
  });

  it.each([
    ['without to', {}, 'to'],
    ['a blank to', { to: '  ' }, 'to'],
    ['a size of 0', { to: 'a@hotel.ua', size: '0' }, 'size'],
    ['a size above 100', { to: 'a@hotel.ua', size: '101' }, 'size'],
    ['a negative page', { to: 'a@hotel.ua', page: '-1' }, 'page'],
    ['an unknown parameter', { to: 'a@hotel.ua', limit: '5' }, 'limit'],
  ])('B-04 AC-1: %s is 422 naming the field', async (_name, query, field) => {
    const app = await testApp();

    const response = await readPage(app, query);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual([field]);
  });

  it('B-04 AC-1: is 404 when test support is off', async () => {
    const app = await testApp({ enableTestSupport: false });

    expect((await readPage(app, { to: 'a@hotel.ua' })).statusCode).toBe(404);
  });
});

describe('the stub mailer', () => {
  const sendOne = async (logCodes: boolean): Promise<string[]> => {
    const lines: string[] = [];
    const mailer = createStubMailer({
      db: openTestDb(),
      log: line => lines.push(line),
      record: false,
      logCodes,
    });
    await mailer.send({
      to: 'a@hotel.ua',
      kind: EmailKind.RegistrationCode,
      subject: 'Confirm your e-mail',
      text: 'Your confirmation code is 123456.',
      code: '123456',
    });
    return lines;
  };

  it('B-04 AC-1: logs the e-mail with its code in development', async () => {
    expect(await sendOne(true)).toEqual([
      'e-mail to a@hotel.ua: Confirm your e-mail\nYour confirmation code is 123456.',
    ]);
  });

  it('B-04 AC-1: logs no code outside development', async () => {
    const lines = await sendOne(false);

    expect(lines).toEqual(['e-mail to a@hotel.ua: Confirm your e-mail']);
    expect(lines.join('')).not.toContain('123456');
  });
});
