import { PathKind, SchemaPath, maxLength, validate } from '@angular/forms/signals';
import { HOTEL_FORM_TEXT } from '../models/admin-hotel.constants';

/** A text the record cannot go without (not blank), and at most `most` characters. */
export function applyRequiredText<TPathKind extends PathKind = PathKind.Root>(
  path: SchemaPath<string, 1, TPathKind>,
  most: number
): void {
  validate(path, ({ value }) =>
    value().trim() ? undefined : { kind: 'required', message: HOTEL_FORM_TEXT.required }
  );
  maxLength(path, most, { message: HOTEL_FORM_TEXT.tooLong(most) });
}
