// B-25 AC-1 … AC-5: POST /admin/staff/block, /unblock and /archive (UC-21, UC-6) — the status of one or
// many accounts, all or none, their sessions ended at once, never oneself or the last active admin.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { StaffMember } from '../../../src/features/admin-staff/schemas.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  readLatestCode,
  readProblem,
  signIn,
  testApp,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import {
  buildAcceptance,
  createInvitedReceptionist,
  getStaff,
  INVITED_PASSWORD,
  postAcceptance,
} from '../../support/staff.ts';

enum StaffAction {
  Block = 'block',
  Unblock = 'unblock',
  Archive = 'archive',
}

type Headers = { authorization: string };

const postChange = (
  app: FastifyInstance,
  request: { action: StaffAction; headers: Headers; payload: unknown }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/admin/staff/${request.action}`,
    headers: request.headers,
    payload: request.payload as object,
  });

const readStatus = async (userId: string): Promise<UserStatus> =>
  (
    await openTestDb()
      .selectFrom('users')
      .select('status')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow()
  ).status;

/** Leaves only these admins ACTIVE, so that "the last active admin" is the test's own. */
const keepOnlyAdmins = (keep: readonly string[]) =>
  openTestDb()
    .updateTable('users')
    .set({ status: UserStatus.Blocked })
    .where('role', '=', Role.Admin)
    .where('status', '=', UserStatus.Active)
    .where('id', 'not in', [...keep])
    .execute();

/** A receptionist who can sign in, with a live session. */
const createActiveReceptionist = (app: FastifyInstance) =>
  createSignedInUser(app, Role.Receptionist);

describe('POST /admin/staff/block, /unblock, /archive', () => {
  it('B-25 AC-1: a blocked account is 401 at its next request and at sign-in, and signs in again once unblocked @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createActiveReceptionist(app);
    expect((await getStaff(app, bearer(member.session))).statusCode).toBe(403);

    const blocked = await postChange(app, {
      action: StaffAction.Block,
      headers: admin,
      payload: { ids: [member.id] },
    });

    expect(blocked.statusCode).toBe(200);
    expect(blocked.json<{ items: StaffMember[] }>().items).toMatchObject([
      { id: member.id, status: UserStatus.Blocked },
    ]);
    expect((await getStaff(app, bearer(member.session))).statusCode).toBe(401);
    expect((await signIn(app, member)).statusCode).toBe(401);

    const unblocked = await postChange(app, {
      action: StaffAction.Unblock,
      headers: admin,
      payload: { ids: [member.id] },
    });

    expect(unblocked.json<{ items: StaffMember[] }>().items[0]?.status).toBe(UserStatus.Active);
    expect((await signIn(app, member)).statusCode).toBe(200);
  });

  it('B-25 AC-1: an archived account is 401 at its next request and at sign-in, and is listed only in the archive @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createActiveReceptionist(app);

    const archived = await postChange(app, {
      action: StaffAction.Archive,
      headers: admin,
      payload: { ids: [member.id] },
    });

    expect(archived.statusCode).toBe(200);
    expect(archived.json<{ items: StaffMember[] }>().items[0]?.status).toBe(UserStatus.Archived);
    expect((await getStaff(app, bearer(member.session))).statusCode).toBe(401);
    expect((await signIn(app, member)).statusCode).toBe(401);
    const query = { query: member.email, status: [] as string[] };
    const staff = (await getStaff(app, admin, query)).json<{ items: StaffMember[] }>().items;
    const archive = (await getStaff(app, admin, { ...query, archived: true })).json<{
      items: StaffMember[];
    }>().items;
    expect(staff).toEqual([]);
    expect(archive.map(item => item.id)).toEqual([member.id]);
  });

  it('B-25 AC-1: an account that never accepted its invitation is INVITED after unblock, and accepts it @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const invited = await createInvitedReceptionist(app, admin);

    await postChange(app, {
      action: StaffAction.Block,
      headers: admin,
      payload: { ids: [invited.id] },
    });
    const unblocked = await postChange(app, {
      action: StaffAction.Unblock,
      headers: admin,
      payload: { ids: [invited.id] },
    });

    expect(unblocked.json<{ items: StaffMember[] }>().items[0]).toMatchObject({
      status: UserStatus.Invited,
      hotels: [{ id: invited.hotelId }],
    });
    const accepted = await postAcceptance(app, await buildAcceptance(app, invited.email));
    expect(accepted.statusCode).toBeLessThan(300);
    expect(await readStatus(invited.id)).toBe(UserStatus.Active);
  });

  it('B-25 AC-2: blocking or unblocking an archived account is 409 and it stays archived @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createUser(app, { role: Role.Receptionist, status: UserStatus.Archived });

    for (const action of [StaffAction.Block, StaffAction.Unblock] as const) {
      const response = await postChange(app, {
        action: action,
        headers: admin,
        payload: { ids: [member.id] },
      });
      expect(response.statusCode).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
    }
    expect(await readStatus(member.id)).toBe(UserStatus.Archived);
  });

  it('B-25 AC-3: blocking or archiving oneself is 409 naming BKG-STAFF-001 @BKG-STAFF-001', async () => {
    const app = await testApp();
    const self = await createSignedInUser(app, Role.Admin);

    for (const action of [StaffAction.Block, StaffAction.Archive] as const) {
      const response = await postChange(app, {
        action: action,
        headers: bearer(self.session),
        payload: { ids: [self.id] },
      });
      expect(response.statusCode).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
    }
    expect(await readStatus(self.id)).toBe(UserStatus.Active);
  });

  it('B-25 AC-3: an admin may block another admin while one stays active, and the one left is never closed @BKG-STAFF-001', async () => {
    const app = await testApp();
    const actor = await createSignedInUser(app, Role.Admin);
    const other = await createUser(app, { role: Role.Admin });
    await keepOnlyAdmins([actor.id, other.id]);

    const blocked = await postChange(app, {
      action: StaffAction.Block,
      headers: bearer(actor.session),
      payload: { ids: [other.id] },
    });

    expect(blocked.statusCode).toBe(200);
    expect(await readStatus(other.id)).toBe(UserStatus.Blocked);
    const self = await postChange(app, {
      action: StaffAction.Archive,
      headers: bearer(actor.session),
      payload: { ids: [actor.id] },
    });
    expect(self.statusCode).toBe(409);
    expect(await readStatus(actor.id)).toBe(UserStatus.Active);
  });

  it.each([StaffAction.Block, StaffAction.Archive] as const)(
    'B-25 AC-3: two admins who %s each other at the same moment leave at least one ACTIVE @BKG-STAFF-001',
    async action => {
      const app = await testApp();
      const first = await createSignedInUser(app, Role.Admin);
      const second = await createSignedInUser(app, Role.Admin);

      const answers = await Promise.all([
        postChange(app, {
          action: action,
          headers: bearer(first.session),
          payload: { ids: [second.id] },
        }),
        postChange(app, {
          action: action,
          headers: bearer(second.session),
          payload: { ids: [first.id] },
        }),
      ]);

      // The one that comes second is refused by the last-admin rule (409) or, when the first has
      // committed before its session is read, already signed out (401): never both succeed.
      const codes = answers.map(answer => answer.statusCode).sort();
      expect(codes[0]).toBe(200);
      expect([401, 409]).toContain(codes[1]);
      const statuses = await Promise.all([readStatus(first.id), readStatus(second.id)]);
      expect(statuses.filter(status => status === UserStatus.Active)).toHaveLength(1);
    }
  );

  it('B-25 AC-4: a request with several ids changes all of them, or none when one breaks a rule @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const first = await createUser(app, { role: Role.Receptionist });
    const second = await createUser(app, { role: Role.Receptionist });
    const archived = await createUser(app, {
      role: Role.Receptionist,
      status: UserStatus.Archived,
    });

    const refused = await postChange(app, {
      action: StaffAction.Block,
      headers: admin,
      payload: {
        ids: [first.id, archived.id, second.id],
      },
    });
    expect(refused.statusCode).toBe(409);
    expect(await Promise.all([first, second].map(member => readStatus(member.id)))).toEqual([
      UserStatus.Active,
      UserStatus.Active,
    ]);

    const done = await postChange(app, {
      action: StaffAction.Block,
      headers: admin,
      payload: { ids: [first.id, second.id] },
    });
    expect(done.json<{ items: StaffMember[] }>().items.map(item => item.status)).toEqual([
      UserStatus.Blocked,
      UserStatus.Blocked,
    ]);
  });

  it('B-25 AC-4: an unknown id is 404 and nothing changes; an empty list is 422 @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const member = await createUser(app, { role: Role.Receptionist });
    const customer = await createUser(app, { role: Role.Customer });

    for (const unknown of [randomUUID(), 'not-an-id', customer.id]) {
      const response = await postChange(app, {
        action: StaffAction.Archive,
        headers: admin,
        payload: { ids: [member.id, unknown] },
      });
      expect(response.statusCode).toBe(404);
    }
    expect(await readStatus(member.id)).toBe(UserStatus.Active);
    expect(await readStatus(customer.id)).toBe(UserStatus.Active);
    expect(
      (await postChange(app, { action: StaffAction.Block, headers: admin, payload: { ids: [] } }))
        .statusCode
    ).toBe(422);
    expect(
      (
        await postChange(app, {
          action: StaffAction.Block,
          headers: admin,
          payload: { ids: [member.id, member.id] },
        })
      ).statusCode
    ).toBe(422);
  });

  it('B-25 AC-5: a blocked or archived member cannot sign in after a password reset @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    for (const action of [StaffAction.Block, StaffAction.Archive] as const) {
      const member = await createUser(app, { role: Role.Receptionist });
      await postChange(app, { action: action, headers: admin, payload: { ids: [member.id] } });
      await app.inject({
        method: 'POST',
        url: '/auth/password-resets',
        payload: { email: member.email },
      });
      const code = await readLatestCode(app, member.email);

      const reset = await app.inject({
        method: 'POST',
        url: '/auth/password-resets/confirm',
        payload: { email: member.email, code, password: INVITED_PASSWORD },
      });

      expect(reset.statusCode).toBeLessThan(300);
      expect(
        (await signIn(app, { email: member.email, password: INVITED_PASSWORD })).statusCode
      ).toBe(401);
    }
  });

  it('B-25 AC-5: without a session 401, a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const member = await createUser(app, { role: Role.Receptionist });
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createActiveReceptionist(app);

    for (const action of [StaffAction.Block, StaffAction.Unblock, StaffAction.Archive] as const) {
      const payload = { ids: [member.id] };
      expect(
        (await postChange(app, { action: action, headers: {} as Headers, payload: payload }))
          .statusCode
      ).toBe(401);
      expect(
        (
          await postChange(app, {
            action: action,
            headers: bearer(customer.session),
            payload: payload,
          })
        ).statusCode
      ).toBe(403);
      expect(
        (
          await postChange(app, {
            action: action,
            headers: bearer(receptionist.session),
            payload: payload,
          })
        ).statusCode
      ).toBe(403);
    }
    expect(await readStatus(member.id)).toBe(UserStatus.Active);
  });
});
