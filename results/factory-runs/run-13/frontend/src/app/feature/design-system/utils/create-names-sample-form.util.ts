import { signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';

/** A form of the first and last name holding the given values, with the rules of the registration, for the gallery's samples. Call it where a component builds its fields. */
export function createNamesSampleForm(firstName: string, lastName: string) {
  return form(signal({ firstName, lastName }), path => {
    validatePersonName(path.firstName, PersonNameField.First);
    validatePersonName(path.lastName, PersonNameField.Last);
  });
}
