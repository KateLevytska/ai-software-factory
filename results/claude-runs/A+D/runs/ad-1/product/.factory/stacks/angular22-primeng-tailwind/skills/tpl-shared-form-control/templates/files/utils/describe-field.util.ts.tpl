import { FieldIds } from '@shared/models/field-ids.model';

/** The value of aria-describedby: the hint when there is one, the errors when they are shown. */
export function describeField(ids: FieldIds, hasHint: boolean, hasErrors: boolean): string | null {
  const described = [hasHint ? ids.hint : '', hasErrors ? ids.error : ''].filter(Boolean);
  return described.length ? described.join(' ') : null;
}
