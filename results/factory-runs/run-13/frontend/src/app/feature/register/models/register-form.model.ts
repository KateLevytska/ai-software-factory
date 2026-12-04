import type { Registration } from '@shared/api/generated/api-models';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** Values edited by the registration form (FE-FORM-01): what the request holds, and the confirmation of the password. */
export interface RegisterFormModel extends Registration {
  confirmPassword: string;
}

export const EMPTY_REGISTER_FORM: RegisterFormModel = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

/** The words an alert over the form says of a failed request. */
export interface RegisterFailure {
  readonly title: string;
  readonly text: string;
}

/** What the app says at each field of the registration the server refused (DEF-FLD-09): its own text for the field, never the server's words. */
export const REGISTER_REFUSAL_KIND: Record<keyof Registration, AccountErrorKind> = {
  firstName: AccountErrorKind.FirstNameFormat,
  lastName: AccountErrorKind.LastNameFormat,
  email: AccountErrorKind.EmailFormat,
  password: AccountErrorKind.PasswordRequirements,
};

/** The fields of the registration the server refused: the value that was sent and the error each one shows. */
export type RegisterRefusals = Partial<Record<keyof Registration, ServerRefusal>>;
