import { Me } from '@shared/api/generated/api-models';

/** Tokens and user of the current session; held only by SessionService (FE-AUTH-04). */
export interface SessionState {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** The account as the API answers it: its role decides where the user goes (never the client). */
  readonly user: Me;
}
