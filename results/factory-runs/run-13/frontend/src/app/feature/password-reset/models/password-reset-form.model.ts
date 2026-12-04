import type { PasswordReset } from '@shared/api/generated/api-models';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** The fields of the reset the server can refuse (`POST /auth/password-resets[/confirm]`, 422). */
export type ResetField = keyof PasswordReset;

/** Values edited by the form of the second step (FE-FORM-01): the code, the new password and its confirmation. */
export interface ResetFormModel {
  code: string;
  password: string;
  confirmPassword: string;
}

export const EMPTY_RESET_FORM: ResetFormModel = { code: '', password: '', confirmPassword: '' };

/** What the app says at each field the server refused (DEF-FLD-09): its own text, never the server's words. */
export const RESET_REFUSAL_KIND: Record<ResetField, AccountErrorKind> = {
  email: AccountErrorKind.EmailFormat,
  code: AccountErrorKind.CodeRefused,
  password: AccountErrorKind.PasswordRequirements,
};

/** The fields the server refused: the value that was sent and the error each one shows. */
export type ResetRefusals = Partial<Record<ResetField, ServerRefusal>>;
