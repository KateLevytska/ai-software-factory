import type { ProfileFormModel } from '../models/profile-form.model';

/** Whether two sets of values of the personal data form are the same values (a `computed`'s equality: a new object of the same values changes nothing). */
export function isSameProfileForm(
  first: ProfileFormModel | undefined,
  second: ProfileFormModel | undefined
): boolean {
  return (
    first?.firstName === second?.firstName &&
    first?.lastName === second?.lastName &&
    first?.phone === second?.phone
  );
}
