// B-11: staff accounts (BKG-STAFF-001).
import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  call,
  createHotel,
  createStaff,
  makeEmail,
  PASSWORD,
  registerCustomer,
  signIn,
  type Account,
} from '../../support/data.ts';

async function addReceptionist(
  app: FastifyInstance,
  admin: Account,
  hotelId: string
): Promise<{ id: string; email: string }> {
  const email = makeEmail();
  const member = await call<{ id: string }>(app, {
    method: 'POST',
    url: '/admin/staff',
    token: admin.token,
    payload: { email, role: 'RECEPTIONIST', hotelId },
    expected: 201,
  });
  return { id: member.id, email };
}

describe('B-11 staff accounts', () => {
  it('B-11 AC-1: an admin invites a receptionist of a hotel; the code sets the password @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const hotel = await createHotel(app, admin);
    const member = await addReceptionist(app, admin, hotel.id);
    const list = await call<{ items: { id: string; status: string; hotelId: string }[] }>(app, {
      method: 'GET',
      url: '/admin/staff',
      token: admin.token,
      expected: 200,
    });
    expect(list.items.find(item => item.id === member.id)).toMatchObject({
      status: 'INVITED',
      hotelId: hotel.id,
    });
    const mails = await call<{ items: { text: string }[] }>(app, {
      method: 'GET',
      url: `/test/mails?to=${member.email}`,
    });
    const code = /\d{6}/.exec(mails.items[0]?.text ?? '')?.[0] ?? '';
    await call(app, {
      method: 'POST',
      url: '/auth/invitation/resend',
      payload: { email: makeEmail() },
      expected: 204,
    });
    const session = await call(app, {
      method: 'POST',
      url: '/auth/invitation/accept',
      payload: {
        email: member.email,
        code,
        firstName: 'Ольга',
        lastName: 'Нова',
        password: PASSWORD,
        confirmPassword: PASSWORD,
      },
      expected: 200,
    });
    expect(session).toMatchObject({
      user: { role: 'RECEPTIONIST', status: 'ACTIVE', hotels: [{ id: hotel.id }] },
    });
  });

  it.each([
    [{ role: 'RECEPTIONIST' }, 'hotelId', 422],
    [{ role: 'ADMIN', hotelId: '7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f' }, 'hotelId', 422],
    [{ role: 'RECEPTIONIST', hotelId: '7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f' }, 'hotelId', 422],
    [{ role: 'CUSTOMER' }, 'role', 422],
  ])('B-11 AC-1: adding %j is refused at %s @BKG-STAFF-001', async (input, field, status) => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/admin/staff',
      token: admin.token,
      payload: { email: makeEmail(), ...input },
      expected: status,
    });
    expect(problem.errors[0]?.field).toBe(field);
  });

  it('B-11 AC-1: an e-mail that has an account is refused @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const customer = await registerCustomer(app);
    await call(app, {
      method: 'POST',
      url: '/admin/staff',
      token: admin.token,
      payload: { email: customer.email, role: 'ADMIN' },
      expected: 409,
    });
  });

  it('B-11 AC-2: a blocked account is signed out at its next request, unblocked it signs in again @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const member = await createStaff(app, Role.Admin);
    await call(app, {
      method: 'POST',
      url: '/admin/staff/block',
      token: admin.token,
      payload: { ids: [member.id] },
      expected: 204,
    });
    await call(app, { method: 'GET', url: '/me', token: member.token, expected: 401 });
    await call(app, {
      method: 'POST',
      url: '/auth/login',
      payload: { email: member.email, password: PASSWORD },
      expected: 403,
    });
    await call(app, {
      method: 'POST',
      url: '/admin/staff/unblock',
      token: admin.token,
      payload: { ids: [member.id] },
      expected: 204,
    });
    await signIn(app, member.email);
  });

  it('B-11 AC-3: archived accounts are listed apart and never come back @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const member = await createStaff(app, Role.Admin);
    await call(app, {
      method: 'POST',
      url: '/admin/staff/archive',
      token: admin.token,
      payload: { ids: [member.id] },
      expected: 204,
    });
    const archive = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/admin/staff?archived=true',
      token: admin.token,
      expected: 200,
    });
    expect(archive.items.map(item => item.id)).toContain(member.id);
    const problem = await call<{ rule: string }>(app, {
      method: 'POST',
      url: '/admin/staff/unblock',
      token: admin.token,
      payload: { ids: [member.id] },
      expected: 409,
    });
    expect(problem.rule).toBe('BKG-STAFF-001');
  });

  it('B-11 AC-4: an admin never blocks themselves, and a batch with one broken rule changes nothing @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const member = await createStaff(app, Role.Admin);
    await call(app, {
      method: 'POST',
      url: '/admin/staff/block',
      token: admin.token,
      payload: { ids: [member.id, admin.id] },
      expected: 409,
    });
    await call(app, { method: 'GET', url: '/me', token: member.token, expected: 200 });
    await call(app, {
      method: 'POST',
      url: '/admin/staff/block',
      token: admin.token,
      payload: { ids: ['7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f'] },
      expected: 404,
    });
  });

  it('B-11 AC-5: only an admin manages staff @BKG-STAFF-001', async () => {
    const app = await testApp();
    const receptionist = await createStaff(app, Role.Receptionist);
    await call(app, {
      method: 'GET',
      url: '/admin/staff',
      token: receptionist.token,
      expected: 403,
    });
  });
});
