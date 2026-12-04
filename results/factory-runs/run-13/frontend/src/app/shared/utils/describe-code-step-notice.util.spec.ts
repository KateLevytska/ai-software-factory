import { describe, it, expect } from 'vitest';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { CodeStepAction } from '@shared/models/code-step-action.enum';
import type { CodeStepNoticeInput } from '@shared/models/code-step-notice-input.model';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { describeCodeStepNotice } from './describe-code-step-notice.util';

const EMAIL = 'olena@mail.com';
const NOTHING: CodeStepNoticeInput = {
  lastAction: null,
  confirmationFailed: false,
  resendFailed: false,
  resentTo: null,
};

describe('describeCodeStepNotice', () => {
  it('F-16 AC-4: says nothing before the person did anything, nor of a check that went well', () => {
    expect(describeCodeStepNotice(NOTHING)).toBeNull();
    expect(describeCodeStepNotice({ ...NOTHING, lastAction: CodeStepAction.Confirm })).toBeNull();
  });

  it('F-16 AC-4: says that a new code went to the e-mail, naming it and that the earlier code is void', () => {
    expect(
      describeCodeStepNotice({ ...NOTHING, lastAction: CodeStepAction.Resend, resentTo: EMAIL })
    ).toEqual({
      variant: AlertVariant.Info,
      title: CODE_STEP_TEXT.resentTitle,
      text: CODE_STEP_TEXT.resent(EMAIL),
    });
    expect(CODE_STEP_TEXT.resent(EMAIL)).toContain('Попередній код більше не діє');
  });

  it('F-16 AC-4: says a failed check or a failed new code as a failure, each with its own title', () => {
    expect(
      describeCodeStepNotice({
        ...NOTHING,
        lastAction: CodeStepAction.Confirm,
        confirmationFailed: true,
      })
    ).toEqual({
      variant: AlertVariant.Default,
      title: CODE_STEP_TEXT.confirmFailedTitle,
      text: CODE_STEP_TEXT.failed,
    });
    expect(
      describeCodeStepNotice({ ...NOTHING, lastAction: CodeStepAction.Resend, resendFailed: true })
        ?.title
    ).toBe(CODE_STEP_TEXT.resendFailedTitle);
  });

  it('F-16 AC-4: speaks only of the last thing done: a check after a new code hides the notice of the code', () => {
    expect(
      describeCodeStepNotice({ ...NOTHING, lastAction: CodeStepAction.Confirm, resentTo: EMAIL })
    ).toBeNull();
  });
});
