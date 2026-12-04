/** The fields of a search a 422 names, each once (AC-4, AC-5): `fieldByParam` says which field each parameter of the API belongs to; a parameter with no field of its own is left out. */
export function listFailedFields<Field extends string>(
  fieldErrors: Readonly<Record<string, string>>,
  fieldByParam: Readonly<Record<string, Field>>
): Field[] {
  const fields = Object.keys(fieldErrors).flatMap(param => fieldByParam[param] ?? []);
  return [...new Set(fields)];
}
