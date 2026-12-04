// Identity: an HMAC-signed access token names its session; every protected request reads that
// session and its account, so sign-out, a block and an archive take effect on the next request
// (docs/architecture: Sessions). The role is the account's, read at each request, never the token's.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Forbidden, Unauthorized } from './errors.ts';
import { RuleId } from './rule-id.ts';
import { findLivePrincipal } from './sessions.ts';

export enum Role {
  Customer = 'CUSTOMER',
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

export interface Principal {
  readonly id: string;
  readonly role: Role;
  readonly sessionId: string;
}

/** What an access token says: the session it belongs to and when it expires (epoch seconds). */
export interface TokenClaims {
  readonly sessionId: string;
  readonly expiresAt: number;
}

const MILLISECONDS_PER_SECOND = 1000;

const sign = (secret: string, payload: string): string =>
  createHmac('sha256', secret).update(payload).digest('base64url');

/** Every token carries an id of its own: two issued in one second for one session still differ (AC-6). */
export function issueToken(secret: string, claims: TokenClaims): string {
  const payload = Buffer.from(JSON.stringify({ ...claims, tokenId: randomUUID() })).toString(
    'base64url'
  );
  return `${payload}.${sign(secret, payload)}`;
}

/** The claims of a token this server signed; null for anything else. Expiry is the caller's to judge. */
export function verifyToken(secret: string, token: string): TokenClaims | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(secret, payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const data = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8')
  ) as Partial<TokenClaims>;
  return typeof data.sessionId === 'string' && typeof data.expiresAt === 'number'
    ? { sessionId: data.sessionId, expiresAt: data.expiresAt }
    : null;
}

/** preHandler: sets request.principal from "Authorization: Bearer <token>" or answers 401. */
export async function requirePrincipal(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const { config, db, clock } = request.server.deps;
  const header = request.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const claims = token ? verifyToken(config.tokenSecret, token) : null;
  const now = clock.realNow();
  if (!claims || claims.expiresAt * MILLISECONDS_PER_SECOND <= now.getTime())
    throw new Unauthorized();
  const principal = await findLivePrincipal(db, claims.sessionId, now);
  if (!principal) throw new Unauthorized();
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

/** The principal set by requirePrincipal (routes declare it as a preHandler). */
export function readPrincipal(request: FastifyRequest): Principal {
  if (!request.principal) throw new Unauthorized();
  return request.principal;
}

/** preHandlers of the admin's operations: a session of an admin, else 401 or 403 (BE-SEC-04). */
export const requireAdmin = [requirePrincipal, requireRole(Role.Admin)];
