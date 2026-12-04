import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the code step of the e-mail change (FE-TEXT-01), in the language of `identity.locale`. */
export const EMAIL_CHANGE_CODE_FORM_TEXT = {
  title: 'Введіть код',
  codeLabel: CODE_STEP_TEXT.label,
  cancel: COMMON_TEXT.cancel,
  submit: COMMON_TEXT.edit,
} as const;
