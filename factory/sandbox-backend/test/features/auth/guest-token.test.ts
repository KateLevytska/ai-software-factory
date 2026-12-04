// Sandbox identity used by the API tests and by QA.
import { describe, expect, it } from 'vitest';
import { issueToken, Role, verifyToken } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';

describe('POST /auth/guest-token', () => {
  it('issues a token for a new customer that the API accepts', async () => {
    const app = await testApp();
    const response = await app.inject({
      method: 'POST',
      url: '/auth/guest-token',
      payload: { name: 'Olena' },
    });
    expect(response.statusCode).toBe(201);
    const { customerId, token } = response.json<{ customerId: string; token: string }>();
    expect(verifyToken('test-secret', token)).toEqual({ id: customerId, role: Role.Customer });
  });

  it('rejects a token signed with another secret', () => {
    const forged = issueToken('another-secret', { id: 'x', role: Role.Admin });
    expect(verifyToken('test-secret', forged)).toBeNull();
    expect(verifyToken('test-secret', 'not-a-token')).toBeNull();
  });

  it('requires a name', async () => {
    const app = await testApp();
    const response = await app.inject({ method: 'POST', url: '/auth/guest-token', payload: {} });
    expect(response.statusCode).toBe(422);
  });
});
