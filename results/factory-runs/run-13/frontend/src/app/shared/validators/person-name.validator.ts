import { required, validate, type SchemaPath } from '@angular/forms/signals';
import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';
import { PersonNameField } from './person-name-field.enum';

/** The errors of each name, so the first name and the last name say their own words (DEF-FLD-09). */
const NAME_ERRORS: Record<
  PersonNameField,
  { required: AccountErrorKind; format: AccountErrorKind }
> = {
  [PersonNameField.First]: {
    required: AccountErrorKind.FirstNameRequired,
    format: AccountErrorKind.FirstNameFormat,
  },
  [PersonNameField.Last]: {
    required: AccountErrorKind.LastNameRequired,
    format: AccountErrorKind.LastNameFormat,
  },
};

/** Checks a first or last name (DEF-ACC-06): required and not blank, trimmed, the product's length and letters. */
export function validatePersonName(path: SchemaPath<string>, field: PersonNameField): void {
  const kinds = NAME_ERRORS[field];
  required(path, { error: buildAccountError(kinds.required) });
  validate(path, ({ value }) => {
    if (value() === '') return null;
    const name = value().trim();
    if (name === '') return buildAccountError(kinds.required);
    const { minLength, maxLength, pattern } = ACCOUNT_RULES.personName;
    const fits = name.length >= minLength && name.length <= maxLength && pattern.test(name);
    return fits ? null : buildAccountError(kinds.format);
  });
}
