import { AlertVariant } from '@shared/models/alert-variant.enum';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { CodeStepAction } from '@shared/models/code-step-action.enum';
import type { CodeStepNoticeInput } from '@shared/models/code-step-notice-input.model';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';

const buildFailure = (title: string): AlertNotice => ({
  variant: AlertVariant.Default,
  title,
  text: CODE_STEP_TEXT.failed,
});

/**
 * What the alert over the code step says of the last thing the person did (FE-ERR-05): that checking
 * the code failed, that asking for a new code failed, or that a new code went to an e-mail — naming it
 * and saying the earlier code no longer works. Nothing before they did anything, and nothing of a
 * request that went well.
 */
export function describeCodeStepNotice(input: CodeStepNoticeInput): AlertNotice | null {
  if (input.lastAction === CodeStepAction.Confirm)
    return input.confirmationFailed ? buildFailure(CODE_STEP_TEXT.confirmFailedTitle) : null;
  if (input.resendFailed) return buildFailure(CODE_STEP_TEXT.resendFailedTitle);
  return input.resentTo === null
    ? null
    : {
        variant: AlertVariant.Info,
        title: CODE_STEP_TEXT.resentTitle,
        text: CODE_STEP_TEXT.resent(input.resentTo),
      };
}
