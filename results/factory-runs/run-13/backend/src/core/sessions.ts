// The session check every protected request makes (docs/architecture: Sessions). The other queries
// of sessions — opening, refreshing, ending — belong to the auth feature's repository.
import { UserStatus } from './db-schema.ts';
import type { Executor } from './db.ts';
import type { Principal } from './security.ts';

/** The account of a session that is not ended or expired, when that account is ACTIVE; else undefined. */
export function findLivePrincipal(
  db: Executor,
  sessionId: string,
  now: Date
): Promise<Principal | undefined> {
  return db
    .selectFrom('sessions')
    .innerJoin('users', 'users.id', 'sessions.user_id')
    .select(['users.id as id', 'users.role as role', 'sessions.id as sessionId'])
    .where('sessions.id', '=', sessionId)
    .where('sessions.ended_at', 'is', null)
    .where('sessions.expires_at', '>', now)
    .where('users.status', '=', UserStatus.Active)
    .executeTakeFirst();
}
