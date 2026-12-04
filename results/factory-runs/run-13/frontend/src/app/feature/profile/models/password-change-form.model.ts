import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import type { PasswordChange } from '@shared/api/generated/api-models';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** Values edited by the dialog (FE-FORM-01): the request's two fields and the confirmation of the new password. */
export interface PasswordChangeFormModel extends PasswordChange {
  confirmPassword: string;
}

export const EMPTY_PASSWORD_CHANGE_FORM: PasswordChangeFormModel = {
  currentPassword: '',
  password: '',
  confirmPassword: '',
};

/** What the app says at each field the server refused (DEF-FLD-09): a wrong current password, a weak new one. */
export const PASSWORD_REFUSAL_KIND: Record<keyof PasswordChange, AccountErrorKind> = {
  currentPassword: AccountErrorKind.CurrentPasswordWrong,
  password: AccountErrorKind.PasswordRequirements,
};

/** The fields of the change the server refused: the value that was sent and the error each one shows. */
export type PasswordChangeRefusals = Partial<Record<keyof PasswordChange, ServerRefusal>>;
