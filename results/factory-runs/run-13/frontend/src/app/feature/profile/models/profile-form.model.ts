import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import type { ProfileChange } from '@shared/models/profile.model';

/** Values edited by the personal data form (FE-FORM-01): what `PUT /me` saves together. */
export type ProfileFormModel = ProfileChange;

export const EMPTY_PROFILE_FORM: ProfileFormModel = { firstName: '', lastName: '', phone: '' };

/** What the app says at each field the server refused (DEF-FLD-09): its own text, never the server's words. */
export const PROFILE_REFUSAL_KIND: Record<keyof ProfileFormModel, AccountErrorKind> = {
  firstName: AccountErrorKind.FirstNameFormat,
  lastName: AccountErrorKind.LastNameFormat,
  phone: AccountErrorKind.PhoneFormat,
};

/** The fields of the profile the server refused: the value that was sent and the error each one shows. */
export type ProfileRefusals = Partial<Record<keyof ProfileFormModel, ServerRefusal>>;
