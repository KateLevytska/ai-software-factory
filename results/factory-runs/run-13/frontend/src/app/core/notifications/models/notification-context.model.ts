import type { NotifiedRole } from '@core/auth/auth.constants';

/** What turns a notification of the API into a row: who reads it, what time it is, in which language. */
export interface NotificationContext {
  readonly role: NotifiedRole;
  readonly now: Date;
  readonly locale: string;
}
