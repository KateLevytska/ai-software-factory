import { type Listed, type SessionBody, listIds, readBody } from '../support/body.ts';
import { buildAuthHeader, buildEmail, buildPassword, Role } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { readLatestCode } from '../support/mails.ts';
import { readProblem } from '../support/problem.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-11 AC-1: an invited receptionist sets a password with the code and signs in @BKG-STAFF-001', async ({
  api,
  made,
  admin,
  hotel,
}) => {
  const email = buildEmail();
  const invited = await api.post('admin/staff', {
    headers: buildAuthHeader(admin),
    data: { email, role: Role.Receptionist, hotelId: hotel.id },
  });
  expect(invited.status()).toBe(201);
  const member = await readBody<{ id: string }>(invited);
  made.userIds.push(member.id);
  expect(member).toMatchObject({ email, status: 'INVITED', hotelId: hotel.id });
  const password = buildPassword();
  const accepted = await api.post('auth/invitation/accept', {
    data: {
      email,
      code: await readLatestCode(api, email),
      firstName: 'Олег',
      lastName: 'Рецепція',
      password,
      confirmPassword: password,
    },
  });
  expect(accepted.status()).toBe(200);
  expect((await readBody<SessionBody>(accepted)).user.role).toBe(Role.Receptionist);
});

test('B-11 AC-1: a receptionist is not invited without a hotel @BKG-STAFF-001', async ({
  api,
  admin,
}) => {
  const response = await api.post('admin/staff', {
    headers: buildAuthHeader(admin),
    data: { email: buildEmail(), role: Role.Receptionist },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).errors?.map(error => error.field)).toEqual(['hotelId']);
});

test('B-11 AC-2: a blocked receptionist is signed out at the next request @BKG-STAFF-001', async ({
  api,
  admin,
  receptionist,
}) => {
  const blocked = await api.post('admin/staff/block', {
    headers: buildAuthHeader(admin),
    data: { ids: [receptionist.id] },
  });
  expect(blocked.status()).toBe(204);
  const response = await api.get('desk/bookings', { headers: buildAuthHeader(receptionist) });
  expect(response.status()).toBe(401);
  expect((await readProblem(response)).status).toBe(401);
});

test('B-11 AC-2: an unblocked receptionist signs in again @BKG-STAFF-001', async ({
  api,
  admin,
  receptionist,
}) => {
  await api.post('admin/staff/block', {
    headers: buildAuthHeader(admin),
    data: { ids: [receptionist.id] },
  });
  const unblocked = await api.post('admin/staff/unblock', {
    headers: buildAuthHeader(admin),
    data: { ids: [receptionist.id] },
  });
  expect(unblocked.status()).toBe(204);
  const response = await api.post('auth/login', {
    data: { email: receptionist.email, password: receptionist.password },
  });
  expect(response.status()).toBe(200);
  expect((await readBody<SessionBody>(response)).user.role).toBe(Role.Receptionist);
});

test('B-11 AC-3: an archived account is listed in the archive only @BKG-STAFF-001', async ({
  api,
  admin,
  receptionist,
}) => {
  const archived = await api.post('admin/staff/archive', {
    headers: buildAuthHeader(admin),
    data: { ids: [receptionist.id] },
  });
  expect(archived.status()).toBe(204);
  const working = await readBody<Listed>(
    await api.get('admin/staff', { headers: buildAuthHeader(admin) })
  );
  const archive = await api.get('admin/staff', {
    headers: buildAuthHeader(admin),
    params: { archived: true },
  });
  expect(archive.status()).toBe(200);
  expect(listIds(working)).not.toContain(receptionist.id);
  expect((await readBody<Listed>(archive)).items).toContainEqual(
    expect.objectContaining({ id: receptionist.id, status: 'ARCHIVED' })
  );
});

test('B-11 AC-4: an admin cannot block themselves @BKG-STAFF-001', async ({ api, admin }) => {
  const response = await api.post('admin/staff/block', {
    headers: buildAuthHeader(admin),
    data: { ids: [admin.id] },
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgStaff001);
});

test('B-11 AC-4: a batch with one broken rule changes nothing @BKG-STAFF-001', async ({
  api,
  admin,
  receptionist,
}) => {
  const response = await api.post('admin/staff/block', {
    headers: buildAuthHeader(admin),
    data: { ids: [receptionist.id, admin.id] },
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgStaff001);
  const stillWorking = await api.get('desk/bookings', { headers: buildAuthHeader(receptionist) });
  expect(stillWorking.status()).toBe(200);
});

test('B-11 AC-5: a receptionist cannot manage staff @BKG-STAFF-001', async ({
  api,
  receptionist,
}) => {
  const response = await api.get('admin/staff', { headers: buildAuthHeader(receptionist) });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).status).toBe(403);
});
