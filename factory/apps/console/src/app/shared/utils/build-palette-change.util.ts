/** The colours a person changed, by name: what the brand review sends with an approval. */
export function buildPaletteChange(
  colours: readonly { readonly name: string; readonly value: string; readonly changed: boolean }[]
): Record<string, string> {
  return Object.fromEntries(
    colours.filter(colour => colour.changed).map(colour => [colour.name, colour.value])
  );
}
