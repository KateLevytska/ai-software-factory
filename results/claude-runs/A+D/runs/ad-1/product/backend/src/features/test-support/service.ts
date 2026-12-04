// Test support for the backend's tests and QA's black-box suites (never in production, config.ts).
import type { Deps } from '../../core/deps.ts';
import { hashPassword } from '../../core/crypto.ts';
import type { Mail } from '../../core/mailer.ts';
import { runOutboxRound } from '../../core/outbox.ts';
import { UserStatus } from '../../core/security.ts';
import { runTransaction } from '../../core/transactions.ts';
import { clearSignInLockouts } from '../account/service.ts';
import { createNotificationConsumer } from '../notifications/service.ts';
import { deleteHotels, deleteUsers, insertTestUser, listTestData } from './repository.ts';
import type { CleanupInput, TestUserInput } from './schemas.ts';

/** The marks of test data the sweep removes (QA-DATA-07). */
const TEST_DATA = { hotelPrefix: 'QA ', emailDomain: 'qa.example.com' } as const;

export function setClock(deps: Deps, now: string | null): void {
  deps.clock.setPinned(now === null ? null : new Date(now));
}

export function listMails(deps: Deps, to: string): Mail[] {
  return [...deps.mailer.listSent(to)];
}

export async function createTestUser(deps: Deps, input: TestUserInput): Promise<string> {
  const passwordHash = await hashPassword(input.password);
  return runTransaction(deps.db, trx =>
    insertTestUser(trx, {
      email: input.email.toLowerCase(),
      password_hash: passwordHash,
      first_name: input.firstName ?? null,
      last_name: input.lastName ?? null,
      phone: input.phone ?? null,
      role: input.role,
      status: UserStatus.Active,
      email_confirmed: true,
      hotelId: input.hotelId,
    })
  );
}

/** Delivers the pending booking events now, as the worker would. */
export async function runOutbox(deps: Deps): Promise<number> {
  return runOutboxRound(deps.db, createNotificationConsumer(deps), () => deps.clock.getNow());
}

export async function resetLockouts(deps: Deps): Promise<void> {
  await clearSignInLockouts(deps);
}

async function deleteData(
  deps: Deps,
  data: { hotelIds: readonly string[]; userIds: readonly string[] }
): Promise<{ users: number; hotels: number }> {
  const { hotels, files } = await runTransaction(deps.db, async trx => ({
    hotels: await deleteHotels(trx, data.hotelIds),
    files: await deleteUsers(trx, data.userIds),
  }));
  await Promise.all(files.map(key => deps.storage.remove(key)));
  return { users: data.userIds.length, hotels };
}

export async function removeTestData(deps: Deps, input: CleanupInput): Promise<void> {
  await deleteData(deps, { hotelIds: input.hotelIds ?? [], userIds: input.userIds ?? [] });
}

export async function deleteMarkedTestData(deps: Deps): Promise<{ users: number; hotels: number }> {
  return deleteData(deps, await listTestData(deps.db, TEST_DATA));
}
