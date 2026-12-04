import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';

/** User-facing text of the registration form (FE-TEXT-01), in the language of `identity.locale`. */
export const REGISTER_FORM_TEXT = {
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  emailHint: ACCOUNT_FIELD_TEXT.emailHint,
  submit: ACCOUNT_FIELD_TEXT.register,
} as const;
