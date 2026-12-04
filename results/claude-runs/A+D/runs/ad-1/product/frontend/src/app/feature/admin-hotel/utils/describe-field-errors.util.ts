/**
 * The form's words for the fields the server refused (FE-ERR-03): the server's own text is for the
 * logs, so each refused field is said in the page's words; none refused → nothing to say.
 */
export function describeFieldErrors(
  refused: Readonly<Record<string, string>>,
  words: Readonly<Record<string, string>>
): string | null {
  const said = Object.keys(refused).flatMap(field => (words[field] ? [words[field]] : []));
  return said.length ? said.join(' ') : null;
}
