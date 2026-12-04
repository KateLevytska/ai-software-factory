import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';

/** User-facing text of the registration page (FE-TEXT-01, the design's `register.md` §9), in the language of `identity.locale`. */
export const REGISTER_TEXT = {
  eyebrow: 'Реєстрація',
  title: 'Створіть обліковий запис',
  lead: 'Бронюйте номери та стежте за своїми бронюваннями.',
  haveAccount: 'Уже маєте обліковий запис?',
  signIn: ACCOUNT_FIELD_TEXT.signIn,
  codeTitle: CODE_STEP_TEXT.title,
  codeLead: 'Введіть код, щоб завершити реєстрацію.',
  failedTitle: 'Не вдалося зареєструватися',
  failedText: FORM_FAILURE_TEXT.kept,
} as const;
