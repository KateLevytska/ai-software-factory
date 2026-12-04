const BYTE_ORDER_MARK = '﻿';
const QUOTE = '"';

/** The cells of one line of a CSV file: a quoted cell may hold commas and doubled quotes. */
function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line.charAt(index);
    if (quoted && char === QUOTE && line.charAt(index + 1) === QUOTE) {
      cell += QUOTE;
      index++;
    } else if (char === QUOTE) quoted = !quoted;
    else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += char;
  }
  cells.push(cell);
  return cells;
}

/** The rows of a CSV file as the cells of each, the header first (a byte order mark and the last empty line are not rows). */
export function parseCsv(text: string): string[][] {
  const body = text.startsWith(BYTE_ORDER_MARK) ? text.slice(BYTE_ORDER_MARK.length) : text;
  return body
    .split(/\r?\n/)
    .filter(line => line !== '')
    .map(splitLine);
}

/** A text with every run of white space (a no-break space included) as one plain space: how a table and a file write the same price. */
export function normalizeSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
