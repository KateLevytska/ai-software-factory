import type { Photo } from '@shared/api/generated/api-models';
import type { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { ProfileFormModel } from './profile-form.model';

/** What the profile page shows of the person, in words (FE-DATA-03): mapped from the profile in one place. */
export interface ProfileCardViewModel {
  readonly fullName: string;
  readonly roleLabel: string;
  readonly initials: string;
  readonly photo: Photo | null;
  readonly email: string;
  readonly emailStateText: string;
  readonly emailStateVariant: BadgeVariant;
  readonly lead: string;
  /** The values of the personal data form. */
  readonly formValue: ProfileFormModel;
}
