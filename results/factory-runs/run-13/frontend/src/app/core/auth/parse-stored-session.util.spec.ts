import { describe, it, expect } from 'vitest';
import { parseStoredSession } from './parse-stored-session.util';
import { buildSession } from './testing/build-session';

describe('parseStoredSession', () => {
  it('F-02 AC-3: reads back the session that was kept', () => {
    const session = buildSession();
    expect(parseStoredSession(JSON.stringify(session))).toEqual(session);
  });

  it('F-02 AC-3: finds no session when nothing is kept', () => {
    expect(parseStoredSession(null)).toBeNull();
  });

  it('F-02 AC-3: refuses text that is not JSON', () => {
    expect(parseStoredSession('{broken')).toBeNull();
  });

  it('F-02 AC-3: refuses a value that is not a session', () => {
    const noRefreshToken = { ...buildSession(), refreshToken: '' };
    const unknownRole = buildSession();
    const badDate = { ...buildSession(), expiresAt: 'tomorrow' };
    expect(parseStoredSession('42')).toBeNull();
    expect(parseStoredSession(JSON.stringify(noRefreshToken))).toBeNull();
    expect(parseStoredSession(JSON.stringify(badDate))).toBeNull();
    expect(
      parseStoredSession(
        JSON.stringify({ ...unknownRole, user: { ...unknownRole.user, role: 'GUEST' } })
      )
    ).toBeNull();
    expect(parseStoredSession(JSON.stringify({ ...unknownRole, user: null }))).toBeNull();
  });
});
