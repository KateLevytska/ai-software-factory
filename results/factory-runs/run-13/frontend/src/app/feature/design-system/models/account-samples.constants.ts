import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';

const SAMPLE_EMAIL = 'olena@mail.com';

/** Samples of the registration's components (FE-TEXT-01): a code step over its hint, error and notice, as the design's templates show them. */
export const ACCOUNT_SAMPLES = {
  codeHint: CODE_STEP_TEXT.hint(SAMPLE_EMAIL),
  codeErrors: [
    {
      kind: AccountErrorKind.CodeRefused,
      message: ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused],
    },
  ],
  noticeTitle: CODE_STEP_TEXT.resentTitle,
  noticeText: CODE_STEP_TEXT.resent(SAMPLE_EMAIL),
  firstNameInvalid: 'Jon3',
  weakPassword: 'password1',
  password: 'Hotel#2026',
  otherPassword: 'Hotel#2027',
} as const;
