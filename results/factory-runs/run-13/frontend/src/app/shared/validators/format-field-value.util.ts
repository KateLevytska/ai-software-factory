/** A value of a form's field as one string, to compare what was sent with what the field holds later: a list joined by commas, a choice not made or a number not typed as empty. */
export function formatFieldValue(value: string | number | null | readonly string[]): string {
  return Array.isArray(value) ? value.join(',') : String(value ?? '');
}
