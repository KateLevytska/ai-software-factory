import { mergeTests } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  generateStrongPassword,
  readSession,
  sendRefresh,
  sendSignIn,
} from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { createHotel } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { resetPassword } from '../support/password-reset.ts';
import { sendProfileRead } from '../support/profile.ts';
import { RuleId } from '../support/rule-id.ts';
import { createActiveStaff, createInvitedStaff, listInvitationEmails } from '../support/staff.ts';
import type { StaffMember } from '../support/staff.ts';
import {
  CLOSING_CHANGES,
  changeStaffStatus,
  createStaffTarget,
  findListedMember,
  readListedStatus,
  sendStaffStatus,
  StaffAction,
} from '../support/staff-status.ts';

const test = mergeTests(base, hotels, lockout);

for (const row of CLOSING_CHANGES) {
  test(`B-25 AC-1: ${row.action} answers 200 with the account ${row.to} @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made);

    const response = await sendStaffStatus(api, desk.token, {
      action: row.action,
      data: { ids: [target.id] },
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const members = ((await response.json()) as { items: StaffMember[] }).items;
    expect(members.map(member => [member.id, member.status])).toEqual([[target.id, row.to]]);
  });

  test(`B-25 AC-1: after ${row.action} the access token of the account is answered 401 @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made);
    expect((await sendProfileRead(api, readSession(target).accessToken)).status()).toBe(
      HttpStatus.Ok
    );

    await changeStaffStatus(api, desk.token, { action: row.action, ids: [target.id] });

    const response = await sendProfileRead(api, readSession(target).accessToken);
    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });

  test(`B-25 AC-1: after ${row.action} the refresh token of the account is answered 401 @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made);

    await changeStaffStatus(api, desk.token, { action: row.action, ids: [target.id] });

    const response = await sendRefresh(api, readSession(target).refreshToken);
    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });

  test(`B-25 AC-1: after ${row.action} the sign-in of the account is answered 401 @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made);
    expect((await sendSignIn(api, target.email, target.password)).status()).toBe(HttpStatus.Ok);

    await changeStaffStatus(api, desk.token, { action: row.action, ids: [target.id] });

    const response = await sendSignIn(api, target.email, target.password);
    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });
}

test('B-25 AC-1: after unblock the account is ACTIVE and signs in again @BKG-STAFF-001', async ({
  api,
  desk,
  made,
}) => {
  const target = await createStaffTarget(api, made);
  await changeStaffStatus(api, desk.token, { action: StaffAction.Block, ids: [target.id] });
  expect((await sendSignIn(api, target.email, target.password)).status()).toBe(
    HttpStatus.Unauthorized
  );

  const members = await changeStaffStatus(api, desk.token, {
    action: StaffAction.Unblock,
    ids: [target.id],
  });

  expect(members.map(member => [member.id, member.status])).toEqual([
    [target.id, AccountStatus.Active],
  ]);
  const response = await sendSignIn(api, target.email, target.password);
  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as { user: { id: string } }).user.id).toBe(target.id);
});

test('B-25 AC-1: an account that never accepted its invitation is INVITED after unblock @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const invited = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });
  const [blocked] = await changeStaffStatus(api, desk.token, {
    action: StaffAction.Block,
    ids: [invited.id],
  });
  expect(blocked?.status).toBe(AccountStatus.Blocked);

  const response = await sendStaffStatus(api, desk.token, {
    action: StaffAction.Unblock,
    data: { ids: [invited.id] },
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const members = ((await response.json()) as { items: StaffMember[] }).items;
  expect(members.map(member => [member.id, member.status])).toEqual([
    [invited.id, AccountStatus.Invited],
  ]);
  expect(await readListedStatus(api, desk.token, { user: invited })).toBe(AccountStatus.Invited);
  expect((await listInvitationEmails(api, invited.email)).length).toBeGreaterThan(0);
  // the invitation still works: the code mailed before the block sets the password
  await expect(createActiveStaff(api, invited.email)).resolves.toMatchObject({
    user: { id: invited.id },
  });
});

test('B-25 AC-2: an archived account is in the archive and not in the staff list @BKG-STAFF-001', async ({
  api,
  desk,
  made,
}) => {
  const target = await createStaffTarget(api, made);
  expect(await readListedStatus(api, desk.token, { user: target })).toBe(AccountStatus.Active);

  const response = await sendStaffStatus(api, desk.token, {
    action: StaffAction.Archive,
    data: { ids: [target.id] },
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await findListedMember(api, desk.token, { user: target })).toBeUndefined();
  expect(await readListedStatus(api, desk.token, { user: target, archived: true })).toBe(
    AccountStatus.Archived
  );
});

test('B-25 AC-2: an account that is not archived is not in the archive @BKG-STAFF-001', async ({
  api,
  desk,
  made,
}) => {
  const target = await createStaffTarget(api, made);
  const response = await sendStaffStatus(api, desk.token, {
    action: StaffAction.Block,
    data: { ids: [target.id] },
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await findListedMember(api, desk.token, { user: target, archived: true })).toBeUndefined();
  expect(await readListedStatus(api, desk.token, { user: target })).toBe(AccountStatus.Blocked);
});

for (const action of [StaffAction.Block, StaffAction.Unblock]) {
  test(`B-25 AC-2: ${action} of an archived account is 409 and it stays archived @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made, { status: AccountStatus.Archived });

    const response = await sendStaffStatus(api, desk.token, { action, data: { ids: [target.id] } });

    expect(response.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(response)).rule).toBe(RuleId.BkgStaff001);
    expect(await readListedStatus(api, desk.token, { user: target, archived: true })).toBe(
      AccountStatus.Archived
    );
  });
}

/** What a blocked or an archived account tries after it asks for a new password. */
const CLOSED_ACCOUNTS = [AccountStatus.Blocked, AccountStatus.Archived];

for (const status of CLOSED_ACCOUNTS) {
  test(`B-25 AC-5: a ${status} account cannot sign in with a password it set by a reset @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const target = await createStaffTarget(api, made);
    await changeStaffStatus(api, desk.token, {
      action: status === AccountStatus.Blocked ? StaffAction.Block : StaffAction.Archive,
      ids: [target.id],
    });
    const password = generateStrongPassword();
    await resetPassword(api, target.email, password);

    const response = await sendSignIn(api, target.email, password);

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await sendSignIn(api, target.email, target.password)).status()).toBe(
      HttpStatus.Unauthorized
    );
    expect(
      await readListedStatus(api, desk.token, {
        user: target,
        archived: status === AccountStatus.Archived,
      })
    ).toBe(status);
  });
}
