import { describe, it, expect } from 'vitest';
import { Role } from '@shared/api/generated/api-models';
import { buildSession } from './build-session';

describe('buildSession', () => {
  it('F-02 AC-3: builds a customer session that expires in the future, and takes overrides and a role', () => {
    const session = buildSession();
    expect(session.user.role).toBe(Role.Customer);
    expect(Date.parse(session.expiresAt)).toBeGreaterThan(Date.now());
    expect(buildSession({ accessToken: 'x' }, Role.Admin)).toEqual(
      expect.objectContaining({
        accessToken: 'x',
        user: expect.objectContaining({ role: Role.Admin }),
      })
    );
  });
});
