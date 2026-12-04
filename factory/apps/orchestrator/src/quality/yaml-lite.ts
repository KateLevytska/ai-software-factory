// Minimal YAML reader for the Factory's own configuration files (stack.yaml,
// validation.yaml). They use a small, predictable subset: nested maps by
// two-space indentation, lists of scalars or of maps, inline [a, b] lists,
// quoted or plain scalars and # comments. Keeping it dependency-free lets the
// orchestrator run without a build step. Not a general YAML parser.

export type YamlValue =
  string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };

type YamlMap = { [key: string]: YamlValue };

interface Line {
  readonly indent: number;
  readonly text: string;
  readonly number: number;
}

const COMMENT = '#';
const QUOTES = new Set(['"', "'"]);
const DASH = '-';
const ITEM = '- ';
/** How far the keys of a `- key: value` map are indented past its dash. */
const ITEM_INDENT = 2;
const NUMBER = /^-?\d+(\.\d+)?$/;
const NULLS = new Set(['', '~', 'null']);
const BOOLEANS: Readonly<Record<string, boolean>> = { true: true, false: false };
/** `key: value`: the key ends at the first colon followed by a space or the line end. */
const KEY_VALUE = /^([^:'"]+|"[^"]*"|'[^']*'):(?:\s+(.*))?$/;

/** A # at the start of the line or after a space. */
const isCommentStart = (raw: string, index: number): boolean =>
  raw[index] === COMMENT && (index === 0 || /\s/.test(raw[index - 1] ?? ''));

/** The line without its comment: a # at the start or after a space, outside quotes. */
function stripComment(raw: string): string {
  let quote: string | null = null;
  for (let index = 0; index < raw.length; index++) {
    const char = raw[index] ?? '';
    if (!quote && isCommentStart(raw, index)) return raw.slice(0, index);
    if (quote === char) quote = null;
    else if (!quote && QUOTES.has(char)) quote = char;
  }
  return raw;
}

const isQuoted = (text: string): boolean =>
  QUOTES.has(text[0] ?? '') && text.endsWith(text[0] ?? '');
const isInlineList = (text: string): boolean => text.startsWith('[') && text.endsWith(']');

function readScalar(raw: string): YamlValue {
  const text = raw.trim();
  if (NULLS.has(text)) return null;
  if (text in BOOLEANS) return BOOLEANS[text] ?? null;
  if (isQuoted(text)) return text.slice(1, -1);
  if (isInlineList(text)) {
    const inner = text.slice(1, -1).trim();
    return inner ? inner.split(',').map(readScalar) : [];
  }
  return NUMBER.test(text) ? Number(text) : text;
}

/** Splits `key: value` at the first colon that is followed by a space or the line end. */
function splitKey(text: string): [string, string] | null {
  const match = KEY_VALUE.exec(text);
  return match ? [String(readScalar(match[1] ?? '')), match[2] ?? ''] : null;
}

const isItem = (line: Line): boolean => line.text.startsWith(ITEM) || line.text === DASH;

function readLines(source: string): Line[] {
  return source
    .split(/\r?\n/)
    .map((raw, index) => ({ text: stripComment(raw).replace(/\s+$/, ''), number: index + 1 }))
    .filter(line => line.text.trim() !== '')
    .map(line => ({
      indent: line.text.length - line.text.trimStart().length,
      text: line.text.trim(),
      number: line.number,
    }));
}

/** Reads the lines top-down: a block is a map or a list at one indentation. */
class YamlReader {
  private readonly lines: readonly Line[];
  private position = 0;

  constructor(lines: readonly Line[]) {
    this.lines = lines;
  }

  readDocument(): YamlValue {
    const result = this.readBlock(0);
    const rest = this.lines[this.position];
    if (rest) throw new Error(`yaml line ${rest.number}: unexpected indentation`);
    return result;
  }

  private peek(): Line | undefined {
    return this.lines[this.position];
  }

  private readBlock(indent: number): YamlValue {
    const first = this.peek();
    if (!first || first.indent < indent) return null;
    return isItem(first) ? this.readList(first.indent) : this.readMap(first.indent, {});
  }

  /** The value of a key with nothing after its colon: the block indented below it, or null. */
  private readNested(indent: number): YamlValue {
    const next = this.peek();
    return next && next.indent > indent ? this.readBlock(next.indent) : null;
  }

  /** `first`: keys already read (a list item's first key). */
  private readMap(indent: number, first: YamlMap): YamlMap {
    const map: YamlMap = { ...first };
    for (
      let line = this.peek();
      line && line.indent === indent && !line.text.startsWith(ITEM);
      line = this.peek()
    ) {
      const pair = splitKey(line.text);
      if (!pair)
        throw new Error(`yaml line ${line.number}: expected "key: value", got "${line.text}"`);
      this.position++;
      map[pair[0]] = pair[1].trim() ? readScalar(pair[1]) : this.readNested(indent);
    }
    return map;
  }

  private readList(indent: number): YamlValue[] {
    const items: YamlValue[] = [];
    for (
      let line = this.peek();
      line && line.indent === indent && isItem(line);
      line = this.peek()
    ) {
      this.position++;
      items.push(
        this.readItem(line.text === DASH ? '' : line.text.slice(ITEM.length).trim(), indent)
      );
    }
    return items;
  }

  private readItem(rest: string, indent: number): YamlValue {
    if (rest === '') return this.readNested(indent);
    const pair = splitKey(rest);
    if (!pair || QUOTES.has(rest[0] ?? '') || rest.startsWith('[')) return readScalar(rest);
    // "- key: value" starts a map whose further keys are indented past the dash.
    const childIndent = indent + ITEM_INDENT;
    const item: YamlMap = {
      [pair[0]]: pair[1].trim() ? readScalar(pair[1]) : this.readNested(childIndent),
    };
    return this.peek()?.indent === childIndent ? this.readMap(childIndent, item) : item;
  }
}

export function parseYaml(source: string): YamlValue {
  return new YamlReader(readLines(source)).readDocument();
}
