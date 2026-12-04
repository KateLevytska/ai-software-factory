// Identity: HMAC-signed access tokens that name their session, checked against the session and the
// account on every request (DEF-SEC-03, BKG-STAFF-001: a blocked account's next request is 401).
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Forbidden, Unauthorized } from './errors.ts';
import { RuleId } from './rule-id.ts';

export enum Role {
  Customer = 'CUSTOMER',
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

/** An account's state (BKG-STAFF-001): only an active one signs in. */
export enum UserStatus {
  Invited = 'INVITED',
  Active = 'ACTIVE',
  Blocked = 'BLOCKED',
  Archived = 'ARCHIVED',
}

const ROLES: readonly string[] = Object.values(Role);
const MS_PER_SECOND = 1000;

export interface Principal {
  readonly id: string;
  readonly role: Role;
  readonly sessionId: string;
}

/** What an access token says: whose session it is and until when it is valid. */
interface TokenClaims {
  readonly sid: string;
  readonly uid: string;
  readonly role: Role;
  /** Expiry in seconds since the epoch. */
  readonly exp: number;
}

const sign = (secret: string, payload: string): string =>
  createHmac('sha256', secret).update(payload).digest('base64url');

export function issueToken(secret: string, principal: Principal, expiresAt: Date): string {
  const claims: TokenClaims = {
    sid: principal.sessionId,
    uid: principal.id,
    role: principal.role,
    exp: Math.floor(expiresAt.getTime() / MS_PER_SECOND),
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${payload}.${sign(secret, payload)}`;
}

const isClaims = (data: Partial<TokenClaims>): data is TokenClaims =>
  typeof data.sid === 'string' &&
  typeof data.uid === 'string' &&
  typeof data.exp === 'number' &&
  typeof data.role === 'string' &&
  ROLES.includes(data.role);

/** The principal of a valid, unexpired token signed with the secret; null otherwise. */
export function verifyToken(secret: string, token: string, now: Date): Principal | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(secret, payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const data = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8')
  ) as Partial<TokenClaims>;
  if (!isClaims(data) || data.exp * MS_PER_SECOND <= now.getTime()) return null;
  return { id: data.uid, role: data.role, sessionId: data.sid };
}

/** The session is open and its account active: the token alone is not enough (BKG-STAFF-001). */
async function isSessionOpen(request: FastifyRequest, principal: Principal): Promise<boolean> {
  const { db, clock } = request.server.deps;
  const row = await db
    .selectFrom('sessions')
    .innerJoin('users', 'users.id', 'sessions.user_id')
    .select('users.role')
    .where('sessions.id', '=', principal.sessionId)
    .where('sessions.user_id', '=', principal.id)
    .where('sessions.revoked_at', 'is', null)
    .where('sessions.expires_at', '>', clock.getWallNow())
    .where('users.status', '=', UserStatus.Active)
    .executeTakeFirst();
  return row?.role === principal.role;
}

/** preHandler: sets request.principal from "Authorization: Bearer <token>" or answers 401. */
export async function requirePrincipal(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const header = request.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const { config, clock } = request.server.deps;
  const principal = token ? verifyToken(config.tokenSecret, token, clock.getWallNow()) : null;
  if (!principal || !(await isSessionOpen(request, principal))) throw new Unauthorized();
  request.principal = principal;
}

/** preHandler factory for role checks on a route (BE-SEC-04). */
export function requireRole(...roles: Role[]): (request: FastifyRequest) => Promise<void> {
  return async request => {
    if (!request.principal) throw new Unauthorized();
    if (!roles.includes(request.principal.role))
      throw new Forbidden('Not allowed for your role.', RuleId.BkgAuth001);
  };
}

/** A route only these roles reach: the session, then the role (BE-SEC-04). */
export function allowRoles(...roles: Role[]): {
  preHandler: ((request: FastifyRequest, reply: FastifyReply) => Promise<void>)[];
} {
  return { preHandler: [requirePrincipal, requireRole(...roles)] };
}

/** The principal set by requirePrincipal (routes declare it as a preHandler). */
export function readPrincipal(request: FastifyRequest): Principal {
  if (!request.principal) throw new Unauthorized();
  return request.principal;
}
