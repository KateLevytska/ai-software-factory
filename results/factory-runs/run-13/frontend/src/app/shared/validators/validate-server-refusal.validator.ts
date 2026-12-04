import { validate, type SchemaPath, type ValidationError } from '@angular/forms/signals';
import { formatFieldValue } from './format-field-value.util';

/** What the server refused at a field: the value that was sent and the app's own error for it. */
export interface ServerRefusal {
  readonly sentValue: string;
  readonly error: ValidationError.WithoutFieldTree;
}

/**
 * Shows the server's refusal of a field at that field (FE-ERR-03) for as long as the field holds the
 * value that was sent: once the person changes it, the error is gone. `refusal` says what was
 * refused, or `null` while nothing was.
 */
export function validateServerRefusal<Value extends string | number | null | string[]>(
  path: SchemaPath<Value>,
  refusal: () => ServerRefusal | null
): void {
  validate(path, ({ value }) => {
    const refused = refusal();
    return refused && refused.sentValue === formatFieldValue(value()) ? refused.error : null;
  });
}
