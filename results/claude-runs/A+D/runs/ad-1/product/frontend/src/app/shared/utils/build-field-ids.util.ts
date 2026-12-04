import { FieldIds } from '@shared/models/field-ids.model';

/** The ids of a field from its input id, so the frame and the control agree on them. */
export function buildFieldIds(inputId: string): FieldIds {
  return { input: inputId, hint: `${inputId}-hint`, error: `${inputId}-error` };
}
