import { AccountRole, AccountStatus } from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, sendProfileRead } from '../support/profile.ts';
import { RuleId } from '../support/rule-id.ts';
import { CLOSING_CHANGES, readAccountStatus, sendStaffStatus } from '../support/staff-status.ts';

const test = base;

for (const { action } of CLOSING_CHANGES) {
  test(`B-25 AC-3: an admin who tries to ${action} themselves is answered 409 naming BKG-STAFF-001 and stays ACTIVE @BKG-STAFF-001`, async ({
    api,
    made,
  }) => {
    const admin = await createSignedInUser(api, made, AccountRole.Admin);

    const response = await sendStaffStatus(api, admin.token, {
      action,
      data: { ids: [admin.user.id] },
    });

    expect(response.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(response)).rule).toBe(RuleId.BkgStaff001);
    expect(await readAccountStatus(api, admin.token, admin.user)).toBe(AccountStatus.Active);
    expect((await sendProfileRead(api, admin.token)).status()).toBe(HttpStatus.Ok);
  });

  test(`B-25 AC-3: two admins who ${action} each other at the same moment leave at least one ACTIVE @BKG-STAFF-001`, async ({
    api,
    made,
  }) => {
    const first = await createSignedInUser(api, made, AccountRole.Admin);
    const second = await createSignedInUser(api, made, AccountRole.Admin);
    const witness = await createSignedInUser(api, made, AccountRole.Admin);

    const answers = await Promise.all([
      sendStaffStatus(api, first.token, { action, data: { ids: [second.user.id] } }),
      sendStaffStatus(api, second.token, { action, data: { ids: [first.user.id] } }),
    ]);

    const allowed = [HttpStatus.Ok, HttpStatus.Unauthorized, HttpStatus.Conflict];
    expect(
      answers.map(answer => answer.status()).filter(status => !allowed.includes(status))
    ).toEqual([]);
    const statuses = await Promise.all(
      [first, second].map(admin => readAccountStatus(api, witness.token, admin.user))
    );
    expect(
      statuses.filter(status => status === AccountStatus.Active).length
    ).toBeGreaterThanOrEqual(1);
  });
}
