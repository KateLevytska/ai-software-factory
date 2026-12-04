import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ADMIN,
  PASSWORD,
  adminToken,
  call,
  codeFrom,
  createHotel,
  createReceptionist,
  createTestContext,
  login,
  registerCustomer,
  uniqueEmail,
  PNG,
  type TestContext,
} from '../helpers.ts';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => {
  await ctx.close();
});

describe('sign-in', () => {
  it.each(['not-an-email', 'anna@', 'anna@example', 'anna@@example.com', ''])(
    'rejects the malformed e-mail %j with 422 and an email field error',
    async (email) => {
      const response = await call(ctx, 'POST', '/auth/login', { body: { email, password: 'whatever1' } });
      expect(response.status).toBe(422);
      expect(response.json.error.fields.email).toBeTruthy();
    },
  );

  it('returns the role of the account and ignores a role the client sends', async () => {
    const customer = await registerCustomer(ctx);
    const response = await call(ctx, 'POST', '/auth/login', {
      body: { email: customer.email, password: PASSWORD, role: 'admin', portal: 'admin' },
    });
    expect(response.status).toBe(200);
    expect(response.json.user.role).toBe('customer');

    const admin = await call(ctx, 'POST', '/auth/login', { body: { email: ADMIN.email, password: ADMIN.password } });
    expect(admin.json.user.role).toBe('admin');
  });

  it('refuses a wrong password without telling whether the account exists', async () => {
    const wrong = await call(ctx, 'POST', '/auth/login', { body: { email: ADMIN.email, password: 'Wrong12345' } });
    const unknown = await call(ctx, 'POST', '/auth/login', { body: { email: 'nobody@test.ua', password: 'Wrong12345' } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.json.error.message).toBe(unknown.json.error.message);
  });

  it('signs out: the token stops working', async () => {
    const token = await adminToken(ctx);
    expect((await call(ctx, 'GET', '/auth/session', { token })).status).toBe(200);
    expect((await call(ctx, 'POST', '/auth/logout', { token })).status).toBe(204);
    expect((await call(ctx, 'GET', '/auth/session', { token })).status).toBe(401);
  });
});

describe('registration', () => {
  it('needs the e-mail confirmed with a code before the customer can sign in', async () => {
    const email = uniqueEmail();
    const registered = await call(ctx, 'POST', '/auth/register', {
      body: { firstName: 'Тарас', lastName: 'Шевчук', email, password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    expect(registered.status).toBe(201);

    const early = await call(ctx, 'POST', '/auth/login', { body: { email, password: PASSWORD } });
    expect(early.status).toBe(409);
    expect(early.json.error.code).toBe('EMAIL_NOT_CONFIRMED');

    const code = codeFrom(ctx.mailer, email);
    const wrong = await call(ctx, 'POST', '/auth/confirm-email', {
      body: { email, code: code === '000000' ? '111111' : '000000' },
    });
    expect(wrong.status).toBe(422);

    const confirmed = await call(ctx, 'POST', '/auth/confirm-email', { body: { email, code } });
    expect(confirmed.status).toBe(200);
    expect(confirmed.json.user).toMatchObject({ role: 'customer', emailConfirmed: true, firstName: 'Тарас' });
    expect(await login(ctx, email, PASSWORD)).toBeTruthy();
  });

  it('checks the password rules and its confirmation', async () => {
    const base = { firstName: 'А', lastName: 'Б', email: uniqueEmail() };
    const weak = await call(ctx, 'POST', '/auth/register', {
      body: { ...base, password: 'password', passwordConfirmation: 'password' },
    });
    expect(weak.status).toBe(422);
    expect(weak.json.error.fields.password).toBeTruthy();
    const mismatch = await call(ctx, 'POST', '/auth/register', {
      body: { ...base, password: PASSWORD, passwordConfirmation: `${PASSWORD}x` },
    });
    expect(mismatch.json.error.fields.passwordConfirmation).toBeTruthy();
  });

  it('refuses an e-mail that already has an account', async () => {
    const response = await call(ctx, 'POST', '/auth/register', {
      body: { firstName: 'А', lastName: 'Б', email: ADMIN.email, password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    expect(response.status).toBe(409);
    expect(response.json.error.fields.email).toBeTruthy();
  });

  it('rejects a malformed e-mail at registration', async () => {
    const response = await call(ctx, 'POST', '/auth/register', {
      body: { firstName: 'А', lastName: 'Б', email: 'bad@domain', password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    expect(response.status).toBe(422);
    expect(response.json.error.fields.email).toBeTruthy();
  });
});

describe('the profile', () => {
  it('changes names and phone, and the e-mail only after the code from the new address', async () => {
    const customer = await registerCustomer(ctx);
    const updated = await call(ctx, 'PATCH', '/me', {
      token: customer.token,
      body: { firstName: 'Ольга', lastName: 'Нова', phone: '+380671112233' },
    });
    expect(updated.json).toMatchObject({ firstName: 'Ольга', lastName: 'Нова', phone: '+380671112233' });

    const newEmail = uniqueEmail('new');
    const wrongPassword = await call(ctx, 'POST', '/me/email', {
      token: customer.token,
      body: { email: newEmail, password: 'Nope12345' },
    });
    expect(wrongPassword.status).toBe(422);
    const asked = await call(ctx, 'POST', '/me/email', { token: customer.token, body: { email: newEmail, password: PASSWORD } });
    expect(asked.status).toBe(202);
    expect((await call(ctx, 'GET', '/me', { token: customer.token })).json.email).toBe(customer.email);
    const confirmed = await call(ctx, 'POST', '/me/email/confirm', {
      token: customer.token,
      body: { code: codeFrom(ctx.mailer, newEmail) },
    });
    expect(confirmed.json.email).toBe(newEmail);
  });

  it('changes the password with the current one', async () => {
    const customer = await registerCustomer(ctx);
    const wrong = await call(ctx, 'POST', '/me/password', {
      token: customer.token,
      body: { currentPassword: 'Wrong1234', password: 'Another123', passwordConfirmation: 'Another123' },
    });
    expect(wrong.json.error.fields.currentPassword).toBeTruthy();
    const changed = await call(ctx, 'POST', '/me/password', {
      token: customer.token,
      body: { currentPassword: PASSWORD, password: 'Another123', passwordConfirmation: 'Another123' },
    });
    expect(changed.status).toBe(204);
    expect(await login(ctx, customer.email, 'Another123')).toBeTruthy();
  });

  it('keeps a photo through the storage and refuses files that are not images', async () => {
    const customer = await registerCustomer(ctx);
    const notImage = await call(ctx, 'PUT', '/me/photo', {
      token: customer.token,
      payload: Buffer.from('<svg/>'),
      headers: { 'content-type': 'image/png' },
    });
    expect(notImage.status).toBe(422);
    const uploaded = await call(ctx, 'PUT', '/me/photo', {
      token: customer.token,
      payload: PNG,
      headers: { 'content-type': 'image/png' },
    });
    expect(uploaded.status).toBe(200);
    const file = await ctx.app.inject({ method: 'GET', url: uploaded.json.photoUrl });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
  });

  it('is only for signed-in people', async () => {
    expect((await call(ctx, 'GET', '/me')).status).toBe(401);
  });
});

describe('staff accounts', () => {
  it('lets an admin add a receptionist who sets a password with the code from the invitation', async () => {
    const admin = await adminToken(ctx);
    const hotel = await createHotel(ctx, admin);
    const receptionist = await createReceptionist(ctx, admin, hotel.id);
    const session = await call(ctx, 'POST', '/auth/login', { body: { email: receptionist.email, password: PASSWORD } });
    expect(session.json.user).toMatchObject({ role: 'receptionist', hotelId: hotel.id });
  });

  it('blocks, unblocks and archives staff; a blocked person cannot sign in', async () => {
    const admin = await adminToken(ctx);
    const hotel = await createHotel(ctx, admin);
    const receptionist = await createReceptionist(ctx, admin, hotel.id);

    expect((await call(ctx, 'POST', `/admin/staff/${receptionist.id}/block`, { token: admin })).json.status).toBe('blocked');
    expect((await call(ctx, 'GET', '/auth/session', { token: receptionist.token })).status).toBe(401);
    const refused = await call(ctx, 'POST', '/auth/login', { body: { email: receptionist.email, password: PASSWORD } });
    expect(refused.status).toBe(403);
    expect(refused.json.error.code).toBe('ACCOUNT_BLOCKED');

    expect((await call(ctx, 'POST', `/admin/staff/${receptionist.id}/unblock`, { token: admin })).json.status).toBe('active');
    expect(await login(ctx, receptionist.email, PASSWORD)).toBeTruthy();

    expect((await call(ctx, 'POST', `/admin/staff/${receptionist.id}/archive`, { token: admin })).json.status).toBe('archived');
    const list = await call(ctx, 'GET', '/admin/staff', { token: admin });
    expect(list.json.find((member: { id: number }) => member.id === receptionist.id)).toBeUndefined();
    expect((await call(ctx, 'POST', `/admin/staff/${receptionist.id}/unblock`, { token: admin })).status).toBe(409);
  });

  it('needs a hotel for a receptionist and refuses an admin blocking themself', async () => {
    const admin = await adminToken(ctx);
    const noHotel = await call(ctx, 'POST', '/admin/staff', {
      token: admin,
      body: { email: uniqueEmail(), firstName: 'А', lastName: 'Б', role: 'receptionist' },
    });
    expect(noHotel.json.error.fields.hotelId).toBeTruthy();
    const me = await call(ctx, 'GET', '/me', { token: admin });
    expect((await call(ctx, 'POST', `/admin/staff/${me.json.id}/block`, { token: admin })).status).toBe(409);
  });

  it('adds another admin', async () => {
    const admin = await adminToken(ctx);
    const email = uniqueEmail('admin');
    const created = await call(ctx, 'POST', '/admin/staff', {
      token: admin,
      body: { email, firstName: 'Нова', lastName: 'Адмінка', role: 'admin' },
    });
    expect(created.json).toMatchObject({ role: 'admin', hotelId: null, invitationPending: true });
  });
});

describe('permissions', () => {
  it('the API enforces the role of the account on every protected operation', async () => {
    const admin = await adminToken(ctx);
    const hotel = await createHotel(ctx, admin);
    const customer = await registerCustomer(ctx);
    const receptionist = await createReceptionist(ctx, admin, hotel.id);

    const forCustomer = [
      ['GET', '/admin/staff'],
      ['GET', '/admin/hotels'],
      ['GET', '/admin/reports/hotels?from=2026-01-01&to=2026-01-31'],
      ['GET', '/desk/bookings'],
    ];
    for (const [method, url] of forCustomer) {
      expect((await call(ctx, method!, url!, { token: customer.token })).status, url).toBe(403);
      expect((await call(ctx, method!, url!)).status, url).toBe(401);
    }
    expect((await call(ctx, 'GET', '/admin/staff', { token: receptionist.token })).status).toBe(403);
    expect((await call(ctx, 'GET', '/bookings', { token: receptionist.token })).status).toBe(403);
    // An admin has no bookings area in the first release.
    expect((await call(ctx, 'GET', '/desk/bookings', { token: admin })).status).toBe(403);
    expect((await call(ctx, 'GET', '/bookings', { token: admin })).status).toBe(403);
  });
});
