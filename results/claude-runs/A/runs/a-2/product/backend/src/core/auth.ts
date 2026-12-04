import type { FastifyRequest } from 'fastify';
import type { Db } from './db.ts';
import type { Role, User } from './db-types.ts';
import { forbidden, unauthorized } from './errors.ts';
import { newToken, sha256 } from './crypto.ts';
import { PRODUCT_CONFIG } from './product.ts';

declare module 'fastify' {
  interface FastifyRequest {
    /** The signed-in account, or null for a guest. Set from the bearer token on every request. */
    user: User | null;
    sessionTokenHash: string | null;
  }
}

const DAY_MS = 86_400_000;

export async function createSession(db: Db, userId: number, now: Date): Promise<string> {
  const token = newToken();
  await db
    .insertInto('sessions')
    .values({
      token_hash: sha256(token),
      user_id: userId,
      expires_at: new Date(now.getTime() + PRODUCT_CONFIG.accounts.sessionTtlDays * DAY_MS),
    })
    .execute();
  return token;
}

export async function revokeSessions(db: Db, userId: number, exceptTokenHash?: string | null): Promise<void> {
  let query = db.deleteFrom('sessions').where('user_id', '=', userId);
  if (exceptTokenHash) query = query.where('token_hash', '<>', exceptTokenHash);
  await query.execute();
}

/** Resolves the account of the bearer token; blocked and archived accounts have no session. */
export async function resolveSession(db: Db, authorization: string | undefined, now: Date) {
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{20,})$/);
  if (!match?.[1]) return null;
  const tokenHash = sha256(match[1]);
  const user = await db
    .selectFrom('sessions')
    .innerJoin('users', 'users.id', 'sessions.user_id')
    .selectAll('users')
    .where('sessions.token_hash', '=', tokenHash)
    .where('sessions.expires_at', '>', now)
    .where('users.status', '=', 'active')
    .executeTakeFirst();
  return user ? { user, tokenHash } : null;
}

export function requireUser(request: FastifyRequest): User {
  if (!request.user) throw unauthorized();
  return request.user;
}

export function requireRole(request: FastifyRequest, ...roles: Role[]): User {
  const user = requireUser(request);
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

/** A receptionist and the hotel they work at. */
export function requireReceptionist(request: FastifyRequest): User & { hotel_id: number } {
  const user = requireRole(request, 'receptionist');
  if (user.hotel_id === null) throw forbidden('Вас не призначено до готелю');
  return user as User & { hotel_id: number };
}
