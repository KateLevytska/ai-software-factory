import { mergeTests } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { AccountRole, AccountStatus, generateUnknownId } from '../support/accounts.ts';
import type { Made, TestUser } from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { createSignedInUser } from '../support/profile.ts';
import type { SignedInUser } from '../support/profile.ts';
import { RuleId } from '../support/rule-id.ts';
import type { StaffMember } from '../support/staff.ts';
import {
  createStaffTarget,
  readAccountStatus,
  sendStaffStatus,
  StaffAction,
  STATUS_CHANGES,
} from '../support/staff-status.ts';

const test = mergeTests(base, hotels);

const SEVERAL = 3;

for (const row of STATUS_CHANGES) {
  test(`B-25 AC-4: ${row.action} with several ids changes all of them to ${row.to} @BKG-STAFF-001`, async ({
    api,
    desk,
    made,
  }) => {
    const targets = await Promise.all(
      Array.from({ length: SEVERAL }, () => createStaffTarget(api, made, { status: row.from }))
    );
    const ids = targets.map(target => target.id);

    const response = await sendStaffStatus(api, desk.token, {
      action: row.action,
      data: { ids },
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const members = ((await response.json()) as { items: StaffMember[] }).items;
    expect(members.map(member => member.id).sort()).toEqual([...ids].sort());
    expect(members.map(member => member.status)).toEqual(ids.map(() => row.to));
    for (const target of targets)
      expect(await readAccountStatus(api, desk.token, target)).toBe(row.to);
  });
}

/** An id the batch is refused for: a closed account, or the caller's own. */
interface BreakingId {
  name: string;
  action: StaffAction;
  from: AccountStatus;
  buildId: (api: APIRequestContext, made: Made, caller: SignedInUser) => Promise<string>;
}

const BREAKING_IDS: BreakingId[] = [
  {
    name: 'an archived account in a block',
    action: StaffAction.Block,
    from: AccountStatus.Active,
    buildId: async (api, made) =>
      (await createStaffTarget(api, made, { status: AccountStatus.Archived })).id,
  },
  {
    name: 'an archived account in an unblock',
    action: StaffAction.Unblock,
    from: AccountStatus.Blocked,
    buildId: async (api, made) =>
      (await createStaffTarget(api, made, { status: AccountStatus.Archived })).id,
  },
  {
    name: 'the caller themselves in a block',
    action: StaffAction.Block,
    from: AccountStatus.Active,
    buildId: (_api, _made, caller) => Promise.resolve(caller.user.id),
  },
  {
    name: 'the caller themselves in an archive',
    action: StaffAction.Archive,
    from: AccountStatus.Active,
    buildId: (_api, _made, caller) => Promise.resolve(caller.user.id),
  },
];

for (const row of BREAKING_IDS) {
  test(`B-25 AC-4: ${row.name} refuses the whole request and the other account keeps its status @BKG-STAFF-001`, async ({
    api,
    made,
  }) => {
    const caller = await createSignedInUser(api, made, AccountRole.Admin);
    const good = await createStaffTarget(api, made, { status: row.from });
    const breaking = await row.buildId(api, made, caller);

    const response = await sendStaffStatus(api, caller.token, {
      action: row.action,
      data: { ids: [good.id, breaking] },
    });

    expect(response.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(response)).rule).toBe(RuleId.BkgStaff001);
    expect(await readAccountStatus(api, caller.token, good)).toBe(row.from);
  });
}

/** An id no account has: a UUID nobody created, and a text that is no UUID. */
const UNKNOWN_IDS = [
  { name: 'an unknown id', buildId: generateUnknownId },
  { name: 'an id that is no UUID', buildId: () => 'not-an-id' },
];

for (const change of STATUS_CHANGES)
  for (const row of UNKNOWN_IDS) {
    test(`B-25 AC-4: ${change.action} with ${row.name} is 404 and the other account keeps its status @BKG-STAFF-001`, async ({
      api,
      desk,
      made,
    }) => {
      const good: TestUser = await createStaffTarget(api, made, { status: change.from });

      const response = await sendStaffStatus(api, desk.token, {
        action: change.action,
        data: { ids: [good.id, row.buildId()] },
      });

      expect(response.status()).toBe(HttpStatus.NotFound);
      expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
      expect(await readAccountStatus(api, desk.token, good)).toBe(change.from);
    });
  }

/** Bodies with no id to change: an empty list, and no list at all. */
const NO_IDS_BODIES = [
  { name: 'an empty list', data: { ids: [] } },
  { name: 'no ids', data: {} },
];

for (const change of STATUS_CHANGES)
  for (const row of NO_IDS_BODIES) {
    test(`B-25 AC-4: ${change.action} with ${row.name} is 422 at the field ids @BKG-STAFF-001`, async ({
      api,
      desk,
    }) => {
      const response = await sendStaffStatus(api, desk.token, {
        action: change.action,
        data: row.data,
      });

      expect(response.status()).toBe(HttpStatus.Unprocessable);
      expect(listProblemFields(await readProblem(response))).toContain('ids');
    });
  }
