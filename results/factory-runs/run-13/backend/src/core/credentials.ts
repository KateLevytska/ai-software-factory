// What a new password does to the account, written once for the two ways to set one: a reset by
// code (auth) and a change by the signed-in user (me), BKG-AUTH-003.
import type { Executor } from './db.ts';

export async function setPasswordHash(
  db: Executor,
  userId: string,
  passwordHash: string
): Promise<void> {
  await db
    .updateTable('users')
    .set({ password_hash: passwordHash })
    .where('id', '=', userId)
    .execute();
}

/** Whose sessions end, when, and the one that stays (the session that changed the password). */
interface SessionsToEnd {
  readonly userId: string;
  readonly at: Date;
  readonly exceptSessionId?: string;
}

/** Ends the live sessions of an account but the one named: their tokens are 401 from the next request. */
export async function endSessionsOfUser(db: Executor, scope: SessionsToEnd): Promise<void> {
  let ending = db
    .updateTable('sessions')
    .set({ ended_at: scope.at })
    .where('user_id', '=', scope.userId)
    .where('ended_at', 'is', null);
  if (scope.exceptSessionId) ending = ending.where('id', '<>', scope.exceptSessionId);
  await ending.execute();
}
