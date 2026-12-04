import { AccountRole } from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';
import {
  createStaffTarget,
  readAccountStatus,
  sendStaffStatus,
  STATUS_CHANGES,
} from '../support/staff-status.ts';
import { mergeTests } from '@playwright/test';

const test = mergeTests(base, hotels);

const STATUS_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Receptionist];

for (const change of STATUS_CHANGES) {
  for (const row of NO_SESSION_ROWS) {
    test(`B-25 AC-5: ${change.action} with ${row.name} is answered 401 and the account keeps its status @BKG-AUTH-001`, async ({
      api,
      made,
      desk,
    }) => {
      const target = await createStaffTarget(api, made, { status: change.from });

      const response = await sendStaffStatus(api, await row.buildToken(api, made), {
        action: change.action,
        data: { ids: [target.id] },
      });

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      expect(await readAccountStatus(api, desk.token, target)).toBe(change.from);
    });
  }

  for (const role of STATUS_FORBIDDEN_ROLES) {
    test(`B-25 AC-5: ${change.action} as a ${role} is answered 403 and the account keeps its status @BKG-AUTH-001`, async ({
      api,
      made,
      desk,
    }) => {
      const caller = await createSignedInUser(api, made, role);
      const target = await createStaffTarget(api, made, { status: change.from });

      const response = await sendStaffStatus(api, caller.token, {
        action: change.action,
        data: { ids: [target.id] },
      });

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
      expect(await readAccountStatus(api, desk.token, target)).toBe(change.from);
    });
  }
}
