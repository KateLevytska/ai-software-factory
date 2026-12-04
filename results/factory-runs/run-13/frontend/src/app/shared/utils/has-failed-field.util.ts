/** Whether the API refused `field` for the value the form still holds: the reason stays until the value changes (FE-ERR-03). */
export function hasFailedField<Field extends string>(
  failed: readonly Field[],
  field: Field,
  values: { readonly draft: unknown; readonly applied: unknown }
): boolean {
  return failed.includes(field) && JSON.stringify(values.draft) === JSON.stringify(values.applied);
}
