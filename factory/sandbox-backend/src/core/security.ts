// Sandbox identity: HMAC-signed bearer tokens for customers created through
// POST /auth/guest-token. Enough to prove ownership rules; not a real IdP.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Forbidden, Unauthorized } from './errors.ts';
import { RuleId } from './rule-id.ts';

export enum Role {
  Customer = 'CUSTOMER',
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

const ROLES: readonly string[] = Object.values(Role);

export interface Principal {
  readonly id: string;
  readonly role: Role;
}

const sign = (secret: string, payload: string): string =>
  createHmac('sha256', secret).update(payload).digest('base64url');

export function issueToken(secret: string, principal: Principal): string {
  const payload = Buffer.from(JSON.stringify(principal)).toString('base64url');
  return `${payload}.${sign(secret, payload)}`;
}

export function verifyToken(secret: string, token: string): Principal | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(secret, payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<Principal>;
  return typeof data.id === 'string' && typeof data.role === 'string' && ROLES.includes(data.role)
    ? { id: data.id, role: data.role }
    : null;
}

/** preHandler: sets request.principal from "Authorization: Bearer <token>" or answers 401. */
export async function requirePrincipal(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const header = request.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const principal = token ? verifyToken(request.server.deps.config.tokenSecret, token) : null;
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
