import type { ApiTryResponse } from '@contracts';

/** The last request of one operation, as its form shows it. */
export interface ApiAttemptViewModel {
  readonly sending: boolean;
  readonly answer: (ApiTryResponse & { readonly tone: string; readonly pretty: string }) | null;
  readonly failure: string | null;
}
