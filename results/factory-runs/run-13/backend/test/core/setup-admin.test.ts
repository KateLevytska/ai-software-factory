// UC-5: the first admin of an installation, created by `scripts/setup.ts` (AC-9).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../src/core/db-schema.ts';
import type { Executor } from '../../src/core/db.ts';
import { verifyPassword } from '../../src/core/passwords.ts';
import { Role } from '../../src/core/security.ts';
import { AdminSetup, createFirstAdmin } from '../../src/core/setup-admin.ts';
import { openTestDb } from '../support/db.ts';

const NOW = new Date('2027-03-01T10:00:00Z');
const PASSWORD = 'Hotel#2026';

/** Rolls its work back: the admins other tests made are hidden inside it and nothing stays behind. */
class Rollback extends Error {}

async function runWithoutAdmins(
  db: ReturnType<typeof openTestDb>,
  work: (trx: Executor) => Promise<void>
): Promise<void> {
  await db
    .transaction()
    .execute(async trx => {
      await trx
        .updateTable('users')
        .set({ status: UserStatus.Blocked })
        .where('role', '=', Role.Admin)
        .execute();
      await work(trx);
      throw new Rollback();
    })
    .catch((error: unknown) => {
      if (!(error instanceof Rollback)) throw error;
    });
}

const createSetupEmail = (): string => `setup-${randomUUID()}@hotel.ua`;

describe('the setup of the first admin', () => {
  it('B-02 AC-9: creates one ACTIVE admin who can sign in with the given password, when there is none', async () => {
    const db = openTestDb();
    const email = createSetupEmail();

    await runWithoutAdmins(db, async trx => {
      const outcome = await createFirstAdmin(
        trx,
        { adminEmail: email, adminPassword: PASSWORD },
        NOW
      );

      const admin = await trx
        .selectFrom('users')
        .selectAll()
        .where('email', '=', email)
        .executeTakeFirstOrThrow();
      expect(outcome).toBe(AdminSetup.Created);
      expect(admin).toMatchObject({ role: Role.Admin, status: UserStatus.Active });
      expect(admin.email_confirmed_at).toEqual(NOW);
      expect(await verifyPassword(PASSWORD, admin.password_hash ?? '')).toBe(true);
      expect(admin.password_hash).not.toContain(PASSWORD);
    });
  });

  it('B-02 AC-9: running it again creates no second admin', async () => {
    const db = openTestDb();
    const email = createSetupEmail();

    await runWithoutAdmins(db, async trx => {
      const settings = { adminEmail: email, adminPassword: PASSWORD };
      await createFirstAdmin(trx, settings, NOW);

      const again = await createFirstAdmin(trx, settings, NOW);
      const other = await createFirstAdmin(
        trx,
        { ...settings, adminEmail: createSetupEmail() },
        NOW
      );

      const admins = await trx
        .selectFrom('users')
        .select('email')
        .where('role', '=', Role.Admin)
        .where('status', '=', UserStatus.Active)
        .execute();
      expect([again, other]).toEqual([AdminSetup.AlreadyThere, AdminSetup.AlreadyThere]);
      expect(admins).toEqual([{ email }]);
    });
  });

  it.each([
    ['password1', 'uppercase'],
    ['12345678', 'lowercase'],
    ['Hotel#20261234567', '8–16 characters'],
    ['Hotel2026', 'special character'],
    ['Hotel#2026\n', 'single line'],
  ])(
    'B-02 AC-9: the password %s is refused, naming what it lacks (%s), and nothing is created @BKG-AUTH-003',
    async (password, lacks) => {
      const db = openTestDb();
      const email = createSetupEmail();

      await runWithoutAdmins(db, async trx => {
        await expect(
          createFirstAdmin(trx, { adminEmail: email, adminPassword: password }, NOW)
        ).rejects.toThrow(lacks);

        const rows = await trx
          .selectFrom('users')
          .select('id')
          .where('email', '=', email)
          .execute();
        expect(rows).toEqual([]);
      });
    }
  );

  it('B-02 AC-9: an e-mail outside the format, or settings that are missing, are refused @BKG-AUTH-002', async () => {
    const db = openTestDb();

    await runWithoutAdmins(db, async trx => {
      await expect(
        createFirstAdmin(trx, { adminEmail: 'admin@hotel', adminPassword: PASSWORD }, NOW)
      ).rejects.toThrow('ADMIN_EMAIL');
      await expect(
        createFirstAdmin(trx, { adminEmail: undefined, adminPassword: undefined }, NOW)
      ).rejects.toThrow('ADMIN_EMAIL and ADMIN_PASSWORD');
    });
  });

  it('B-02 AC-9: two setups at once create one admin, not two', async () => {
    const db = openTestDb();
    const email = createSetupEmail();
    const settings = { adminEmail: email, adminPassword: PASSWORD };
    // The race needs a database without an active admin: block the others for real, then give them back.
    const activeAdmins = (
      await db
        .selectFrom('users')
        .select('id')
        .where('role', '=', Role.Admin)
        .where('status', '=', UserStatus.Active)
        .execute()
    ).map(admin => admin.id);
    const setAdmins = (status: UserStatus) =>
      db.updateTable('users').set({ status }).where('id', 'in', activeAdmins).execute();
    if (activeAdmins.length) await setAdmins(UserStatus.Blocked);
    try {
      const outcomes = await Promise.all([
        db.transaction().execute(trx => createFirstAdmin(trx, settings, NOW)),
        db.transaction().execute(trx => createFirstAdmin(trx, settings, NOW)),
      ]);

      expect([...outcomes].sort()).toEqual([AdminSetup.AlreadyThere, AdminSetup.Created]);
    } finally {
      await db.deleteFrom('users').where('email', '=', email).execute();
      if (activeAdmins.length) await setAdmins(UserStatus.Active);
    }
  });
});
