/** One value of the page's URL as text: trimmed, and `null` when it is missing, empty or repeated. */
export function readQueryText(
  raw: Readonly<Record<string, string | readonly string[] | undefined>>,
  param: string
): string | null {
  const value = raw[param];
  const text = typeof value === 'string' ? value.trim() : '';
  return text === '' ? null : text;
}
