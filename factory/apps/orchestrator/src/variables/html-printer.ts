// A tag the Factory writes into a page's head is printed as the product's Prettier prints it, so a
// generated index.html always passes `prettier --check` as it is: on one line when it fits, else one
// attribute per line.

/** The frontend stack's printWidth (.prettierrc of the sandbox, copied into every product). */
const PRINT_WIDTH = 100;
const INDENT = '  ';

/** An attribute of a tag: its name and its value, or none for a boolean attribute (`crossorigin`). */
export interface HtmlAttribute {
  readonly name: string;
  readonly value?: string;
}

const printAttribute = ({ name, value }: HtmlAttribute): string =>
  value === undefined ? name : `${name}="${value}"`;

/** `<link rel="preconnect" href="…" />` at its indent: one line when it fits, else broken. */
export function printVoidTag(
  tag: string,
  attributes: readonly HtmlAttribute[],
  indent: string
): string {
  const printed = attributes.map(printAttribute);
  const line = `${indent}<${tag} ${printed.join(' ')} />`;
  if (line.length <= PRINT_WIDTH) return line;
  return [
    `${indent}<${tag}`,
    ...printed.map(attribute => `${indent}${INDENT}${attribute}`),
    `${indent}/>`,
  ].join('\n');
}
