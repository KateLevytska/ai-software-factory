import type { CodeStepAction } from './code-step-action.enum';

/** What the code step knows of its requests, from which it says what happened (see `describeCodeStepNotice`). */
export interface CodeStepNoticeInput {
  /** What the person did last; none before they did anything. */
  readonly lastAction: CodeStepAction | null;
  /** The check of the code failed for a reason that names no field (a refused code shows at the code instead). */
  readonly confirmationFailed: boolean;
  /** Asking for a new code failed. */
  readonly resendFailed: boolean;
  /** The e-mail a new code was sent to, once it was; none otherwise. */
  readonly resentTo: string | null;
}
