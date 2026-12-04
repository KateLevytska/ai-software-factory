import { signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';

/** A form of a password and its confirmation holding the given values, with the rules of the registration, for the gallery's samples. Call it where a component builds its fields. */
export function createPasswordsSampleForm(password: string, confirmation: string) {
  return form(signal({ password, confirmation }), path => {
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmation, path.password);
  });
}
