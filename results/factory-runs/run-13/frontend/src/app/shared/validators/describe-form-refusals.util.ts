import type { AppError } from '@core/errors/app-error.model';
import type { ServerRefusal } from './validate-server-refusal.validator';

/**
 * The fields of a record's form the server refused (FE-ERR-03), each with the value that was sent and
 * the app's own words for that field (`texts`, DEF-FLD-09). A field the error names and the form does
 * not have gives none, so a failure the fields do not explain is said by the page instead; `readSent`
 * is `null` while nothing was sent.
 */
export function describeFormRefusals<Field extends string>(
  error: AppError | null,
  texts: Readonly<Record<Field, string>>,
  readSent: ((field: Field) => string) | null
): Partial<Record<Field, ServerRefusal>> {
  if (error === null || readSent === null) return {};
  const refusals: Partial<Record<Field, ServerRefusal>> = {};
  for (const field of Object.keys(texts).filter(name => Object.hasOwn(error.fieldErrors, name))) {
    refusals[field as Field] = {
      sentValue: readSent(field as Field),
      error: { kind: field, message: texts[field as Field] },
    };
  }
  return refusals;
}
