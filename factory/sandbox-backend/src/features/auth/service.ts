// Sandbox identity: every call registers a new customer (no passwords, no storage).
import { randomUUID } from 'node:crypto';
import type { Deps } from '../../core/deps.ts';
import { issueToken, Role } from '../../core/security.ts';
import type { GuestToken, GuestTokenRequest } from './schemas.ts';

export function issueGuestToken(deps: Deps, _input: GuestTokenRequest): GuestToken {
  const customerId = randomUUID();
  return {
    customerId,
    token: issueToken(deps.config.tokenSecret, { id: customerId, role: Role.Customer }),
  };
}
