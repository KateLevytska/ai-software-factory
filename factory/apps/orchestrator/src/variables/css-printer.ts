// The generated block of styles.css is printed as the product's Prettier prints it, so a generated
// file always passes `prettier --check` as it is (the template run, a product's lint): a declaration
// longer than the line breaks its function's arguments one per line.

/** The frontend stack's printWidth (.prettierrc of the sandbox, copied into every product). */
const PRINT_WIDTH = 100;
const INDENT = '  ';
/** `  --name: fn(arguments);`: a declaration whose value is one function call. */
const FUNCTION_DECLARATION = /^(\s*)(--[\w-]+|[a-z-]+): ([\w-]+)\((.*)\);$/;

/** A function's arguments split at its own commas, not at those of a nested call. */
function splitArguments(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  [...text].forEach((character, index) => {
    if (character === '(') depth += 1;
    if (character === ')') depth -= 1;
    if (character !== ',' || depth) return;
    parts.push(text.slice(start, index).trim());
    start = index + 1;
  });
  return [...parts, text.slice(start).trim()];
}

/** One declaration line as Prettier prints it: as it is when it fits, else its call's arguments broken. */
export function printDeclaration(line: string): string {
  if (line.length <= PRINT_WIDTH) return line;
  const match = FUNCTION_DECLARATION.exec(line);
  if (!match) return line;
  const [, indent = '', property = '', name = '', text = ''] = match;
  const parts = splitArguments(text);
  const lines = parts.map(
    (part, index) => `${indent}${INDENT}${part}${index < parts.length - 1 ? ',' : ''}`
  );
  return [`${indent}${property}: ${name}(`, ...lines, `${indent});`].join('\n');
}
