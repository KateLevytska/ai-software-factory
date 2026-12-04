import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the first step of the e-mail change (FE-TEXT-01), in the language of `identity.locale`. */
export const EMAIL_CHANGE_FORM_TEXT = {
  title: 'Змінити e-mail',
  lead: 'Надішлемо код на нову адресу. Поки ви його не введете, e-mail не зміниться.',
  emailLabel: 'Нова електронна пошта',
  emailHint: ACCOUNT_FIELD_TEXT.emailHint,
  cancel: COMMON_TEXT.cancel,
  submit: COMMON_TEXT.send,
} as const;
