import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';

/** User-facing text of the sign-in form (FE-TEXT-01), in the language of `identity.locale`. */
export const SIGN_IN_FORM_TEXT = {
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  emailHint: ACCOUNT_FIELD_TEXT.emailHint,
  passwordLabel: ACCOUNT_FIELD_TEXT.password,
  forgot: ACCOUNT_FIELD_TEXT.forgotPassword,
  submit: ACCOUNT_FIELD_TEXT.signIn,
} as const;
