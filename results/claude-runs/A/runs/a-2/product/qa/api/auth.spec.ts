import { expect, test } from '@playwright/test';
import { ADMIN, PASSWORD, apiContext, call, lastCode, uniqueEmail } from '../support/api-client.ts';
import { World } from '../support/world.ts';

const MALFORMED = [
  'plainaddress',
  'anna@',
  '@example.com',
  'anna@example',
  'anna@example.c',
  'an na@example.com',
  'anna@@example.com',
  'anna@example..com',
  '',
];

test.describe('the e-mail format is enforced by the API', () => {
  for (const email of MALFORMED) {
    test(`sign-in rejects ${JSON.stringify(email)} with 422 and an email field error`, async () => {
      const api = await apiContext();
      const result = await call(api, 'POST', '/auth/login', { data: { email, password: 'Whatever1' } });
      expect(result.status).toBe(422);
      expect(result.json.error.fields.email).toBeTruthy();
    });
  }

  test('registration, password recovery and staff invitations reject a malformed e-mail too', async () => {
    const api = await apiContext();
    const world = new World(api);
    const register = await call(api, 'POST', '/auth/register', {
      data: { firstName: 'А', lastName: 'Б', email: 'bad@domain', password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    expect(register.status).toBe(422);
    expect(register.json.error.fields.email).toBeTruthy();
    const forgot = await call(api, 'POST', '/auth/password/forgot', { data: { email: 'bad@' } });
    expect(forgot.status).toBe(422);
    const staff = await call(api, 'POST', '/admin/staff', {
      token: await world.admin(),
      data: { email: 'nope', firstName: 'А', lastName: 'Б', role: 'admin' },
    });
    expect(staff.status).toBe(422);
    expect(staff.json.error.fields.email).toBeTruthy();
  });
});

test.describe('one sign-in for every role', () => {
  test('the server determines the role from the account and ignores a role sent by the client', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const customer = await world.customer();
    const desk = await world.receptionist(hotel.id);

    const asCustomer = await call(api, 'POST', '/auth/login', {
      data: { email: customer.email, password: PASSWORD, role: 'admin', portal: 'admin' },
    });
    expect(asCustomer.status).toBe(200);
    expect(asCustomer.json.user.role).toBe('customer');

    const asDesk = await call(api, 'POST', '/auth/login', { data: { email: desk.email, password: PASSWORD } });
    expect(asDesk.json.user).toMatchObject({ role: 'receptionist', hotelId: hotel.id });

    const asAdmin = await call(api, 'POST', '/auth/login', {
      data: { email: ADMIN.email, password: ADMIN.password, role: 'customer' },
    });
    expect(asAdmin.json.user.role).toBe('admin');
  });

  test('a customer confirms the e-mail with a code before signing in, and signs out', async () => {
    const api = await apiContext();
    const email = uniqueEmail();
    await call(api, 'POST', '/auth/register', {
      data: { firstName: 'Тарас', lastName: 'Код', email, password: PASSWORD, passwordConfirmation: PASSWORD },
    });
    const early = await call(api, 'POST', '/auth/login', { data: { email, password: PASSWORD } });
    expect(early.status).toBe(409);
    const confirmed = await call(api, 'POST', '/auth/confirm-email', { data: { email, code: await lastCode(email) } });
    expect(confirmed.status).toBe(200);
    const token = confirmed.json.token;
    expect((await call(api, 'GET', '/auth/session', { token })).status).toBe(200);
    expect((await call(api, 'POST', '/auth/logout', { token })).status).toBe(204);
    expect((await call(api, 'GET', '/auth/session', { token })).status).toBe(401);
  });
});

test.describe('protected operations enforce the permissions of the authenticated account', () => {
  test('each area refuses guests and other roles', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const customer = await world.customer();
    const desk = await world.receptionist(hotel.id);
    const admin = await world.admin();

    const adminOnly = ['/admin/staff', '/admin/hotels', '/admin/reports/hotels?from=2026-01-01&to=2026-01-31'];
    for (const url of adminOnly) {
      expect((await call(api, 'GET', url)).status, url).toBe(401);
      expect((await call(api, 'GET', url, { token: customer.token })).status, url).toBe(403);
      expect((await call(api, 'GET', url, { token: desk.token })).status, url).toBe(403);
      expect((await call(api, 'GET', url, { token: admin })).status, url).toBe(200);
    }
    expect((await call(api, 'GET', '/desk/bookings', { token: customer.token })).status).toBe(403);
    expect((await call(api, 'GET', '/desk/bookings', { token: admin })).status).toBe(403);
    expect((await call(api, 'GET', '/desk/bookings', { token: desk.token })).status).toBe(200);
    expect((await call(api, 'GET', '/bookings', { token: desk.token })).status).toBe(403);
    expect((await call(api, 'GET', '/bookings', { token: customer.token })).status).toBe(200);
    expect((await call(api, 'GET', '/bookings')).status).toBe(401);
  });

  test('a blocked receptionist loses the session and cannot sign in', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    await call(api, 'POST', `/admin/staff/${desk.id}/block`, { token: await world.admin() });
    expect((await call(api, 'GET', '/desk/bookings', { token: desk.token })).status).toBe(401);
    expect((await call(api, 'POST', '/auth/login', { data: { email: desk.email, password: PASSWORD } })).status).toBe(403);
  });
});
