import { Role, Session } from '@shared/api/generated/api-models';

const ROLES: readonly string[] = Object.values(Role);

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

function isStoredUser(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const user = value as Record<string, unknown>;
  return (
    isText(user['id']) &&
    isText(user['email']) &&
    typeof user['firstName'] === 'string' &&
    typeof user['lastName'] === 'string' &&
    ROLES.includes(user['role'] as string)
  );
}

/** The session kept in the browser, or null when there is none or it is not a session (FE-AUTH-04). */
export function parseStoredSession(raw: string | null): Session | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  const valid =
    isText(candidate['accessToken']) &&
    isText(candidate['refreshToken']) &&
    isText(candidate['expiresAt']) &&
    !Number.isNaN(Date.parse(candidate['expiresAt'])) &&
    isStoredUser(candidate['user']);
  return valid ? (value as Session) : null;
}
