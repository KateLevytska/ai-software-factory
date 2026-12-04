import { UserRole } from './user-role.enum';

/** The signed-in user as the UI needs it. */
export interface SessionUser {
  readonly id: string;
  readonly displayName: string;
  readonly roles: readonly UserRole[];
}

/** Tokens and user of the current session; held only by SessionService (FE-AUTH-04). */
export interface SessionState {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly user: SessionUser;
}

export interface RefreshResponse {
  readonly accessToken: string;
}
