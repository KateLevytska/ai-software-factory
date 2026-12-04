import type { InvitationAcceptance } from '@shared/api/generated/api-models';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** Values edited by the invitation form (FE-FORM-01): what the request holds, and the confirmation of the password. */
export interface InvitationFormModel extends InvitationAcceptance {
  confirmPassword: string;
}

export const EMPTY_INVITATION_FORM: InvitationFormModel = {
  email: '',
  code: '',
  firstName: '',
  lastName: '',
  password: '',
  confirmPassword: '',
};

/** The fields a refusal shows at its own field; a refused code is the code step's (it says why at the code). */
export type InvitationRefusalField = Exclude<keyof InvitationAcceptance, 'code'>;

/** What the app says at each field of the invitation the server refused (DEF-FLD-09): its own text for the field, never the server's words. */
export const INVITATION_REFUSAL_KIND: Record<InvitationRefusalField, AccountErrorKind> = {
  email: AccountErrorKind.EmailFormat,
  firstName: AccountErrorKind.FirstNameFormat,
  lastName: AccountErrorKind.LastNameFormat,
  password: AccountErrorKind.PasswordRequirements,
};

/** The fields of the invitation the server refused: the value that was sent and the error each one shows. */
export type InvitationRefusals = Partial<Record<InvitationRefusalField, ServerRefusal>>;
