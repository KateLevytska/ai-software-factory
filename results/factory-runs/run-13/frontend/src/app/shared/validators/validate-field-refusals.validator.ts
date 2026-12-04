import type { SchemaPath } from '@angular/forms/signals';
import { validateServerRefusal, type ServerRefusal } from './validate-server-refusal.validator';

/**
 * Shows the server's refusal of each of a form's fields at that field (FE-ERR-03): `validateServerRefusal`
 * for every field of `paths`, reading what the server refused at it from `refusals`.
 */
export function validateFieldRefusals<Field extends string>(
  paths: Readonly<Record<Field, SchemaPath<string>>>,
  refusals: () => Partial<Record<Field, ServerRefusal>>
): void {
  for (const field of Object.keys(paths) as Field[])
    validateServerRefusal(paths[field], () => refusals()[field] ?? null);
}
