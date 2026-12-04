import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the personal data form (FE-TEXT-01), in the language of `identity.locale`. */
export const PROFILE_FORM_TEXT = {
  sectionTitle: 'Особисті дані',
  phone: COMMON_TEXT.phone,
  phoneHint: COMMON_TEXT.phoneExample,
  password: ACCOUNT_FIELD_TEXT.password,
  passwordHidden: 'Пароль приховано',
  passwordMask: '••••••••',
  changePassword: COMMON_TEXT.edit,
  changePasswordAria: ACCOUNT_FIELD_TEXT.changePassword,
  submit: COMMON_TEXT.save,
} as const;
