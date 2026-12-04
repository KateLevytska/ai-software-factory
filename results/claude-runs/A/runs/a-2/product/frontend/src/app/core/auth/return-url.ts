import type { Role } from '../api/models';

const AREAS: Record<Role, RegExp> = {
  customer: /^\/(hotels|profile)(\/|\?|#|$)|^\/$/,
  receptionist: /^\/(desk|profile)(\/|\?|#|$)/,
  admin: /^\/(admin|profile)(\/|\?|#|$)/,
};

/** A return address after sign-in: only a path of the app within the role's own area. */
export function safeReturnUrl(url: string | null | undefined, role: Role): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//')) return null;
  return AREAS[role].test(url) ? url : null;
}
