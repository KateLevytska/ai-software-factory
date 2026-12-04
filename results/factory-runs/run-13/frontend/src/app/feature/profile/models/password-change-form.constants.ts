import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';

/** User-facing text of the dialog that changes the password (FE-TEXT-01), in the language of `identity.locale`. */
export const PASSWORD_CHANGE_FORM_TEXT = {
  title: ACCOUNT_FIELD_TEXT.changePassword,
  currentPassword: 'Поточний пароль',
  newPassword: ACCOUNT_FIELD_TEXT.newPassword,
  cancel: COMMON_TEXT.cancel,
  submit: COMMON_TEXT.edit,
  failed: FORM_FAILURE_TEXT.kept,
} as const;
