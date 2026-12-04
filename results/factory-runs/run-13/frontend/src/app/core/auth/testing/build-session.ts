import { Role, type Session } from '@shared/api/generated/api-models';

const ONE_HOUR = 3_600_000;

/** A session as the API answers sign-in and refresh: expires in an hour, a customer unless told otherwise. */
export function buildSession(
  overrides: Partial<Session> = {},
  role: Role = Role.Customer
): Session {
  return {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    expiresAt: new Date(Date.now() + ONE_HOUR).toISOString(),
    user: { id: 'u-1', role, firstName: 'Олена', lastName: 'Коваль', email: 'olena@mail.com' },
    ...overrides,
  };
}
