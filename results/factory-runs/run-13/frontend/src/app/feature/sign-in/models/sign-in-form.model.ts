import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';

/** Values edited by the sign-in form (FE-FORM-01): what the request holds, and nothing else. */
export interface SignInFormModel {
  email: string;
  password: string;
}

export const EMPTY_SIGN_IN_FORM: SignInFormModel = { email: '', password: '' };

/** What the app says at a field the server refused (DEF-FLD-09): its own text for the field, never the server's words. */
export const SERVER_REFUSAL_KIND: Record<keyof SignInFormModel, AccountErrorKind> = {
  email: AccountErrorKind.EmailFormat,
  password: AccountErrorKind.PasswordRequirements,
};
