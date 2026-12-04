// An index of what a folder of TypeScript already has: every export with its parameters and the
// first sentence of its doc comment. An agent reads it in one call instead of opening each shared
// file to learn what is there, and reuses a function instead of writing a second one (run-12:
// about 20 reads and searches in a frontend run; duplicates were the reviewers' second finding).
// A stack says which files are indexed and may describe a file its own way (an Angular component).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DOC_SENTENCE_LENGTH = 140;

const toPosix = path => path.split(sep).join('/');

function walk(dir, scope, out = []) {
  for (const name of readdirSync(dir)) {
    if (scope.skipped.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, scope, out);
    else out.push(toPosix(relative(scope.root, path)));
  }
  return out;
}

const FUNCTION_EXPORT =
  /^export\s+(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)\s*(?:<[^>(]*>)?\(([^)]*)\)/gm;
const ARROW_EXPORT =
  /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?\(([^)]*)\)\s*(?::[^=]+)?=>/gm;
const CONSTANT_EXPORT =
  /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=(?!\s*(?:async\s+)?\()/gm;
const CLASS_EXPORT = /^export\s+(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/gm;
const TYPE_EXPORT = /^export\s+(enum|type|interface)\s+([A-Za-z_$][\w$]*)/gm;
const PUBLIC_METHOD =
  /^ {2}(?:async\s+)?(?!private|protected|constructor|get\b|set\b|static\b)([a-z][\w$]*)\s*\(([^)]*)\)/gm;

/** Parameter names only: `request: APIRequestContext, input?: X, days = 1` → `request, input?, days?`. */
function listParameters(text) {
  let depth = 0;
  let current = '';
  const parts = [];
  for (const char of text) {
    if ('<({['.includes(char)) depth++;
    if ('>)}]'.includes(char)) depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  parts.push(current);
  return parts
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const name = /^(?:\.\.\.)?\s*([A-Za-z_$][\w$]*|\{[^}]*\})/.exec(part)?.[1] ?? part;
      const optional = /^[^:=]*\?\s*:|=/.test(part) ? '?' : '';
      return `${name.startsWith('{') ? '{…}' : name}${optional}`;
    })
    .join(', ');
}

/** The first sentence of the doc comment right above `index`, or ''. */
export function readDoc(text, index) {
  const before = text.slice(0, index).trimEnd();
  if (!before.endsWith('*/')) return '';
  const start = before.lastIndexOf('/**');
  if (start < 0) return '';
  const body = before
    .slice(start + 3, -2)
    .split('\n')
    .map(line => line.replace(/^\s*\*\s?/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentence = /^(.*?[.!?])(\s|$)/.exec(body)?.[1] ?? body;
  return sentence.length > DOC_SENTENCE_LENGTH
    ? `${sentence.slice(0, DOC_SENTENCE_LENGTH - 1)}…`
    : sentence;
}

export const withDoc = (line, doc) => (doc ? `${line} — ${doc}` : line);

/** The exports of one file: functions with their parameters, constants, classes with their public methods, types. */
export function describeFile(text) {
  const lines = [];
  for (const match of text.matchAll(FUNCTION_EXPORT))
    lines.push({
      index: match.index,
      text: withDoc(`${match[1]}(${listParameters(match[2])})`, readDoc(text, match.index)),
    });
  for (const match of text.matchAll(ARROW_EXPORT))
    lines.push({
      index: match.index,
      text: withDoc(`${match[1]}(${listParameters(match[2])})`, readDoc(text, match.index)),
    });
  for (const match of text.matchAll(CONSTANT_EXPORT))
    lines.push({ index: match.index, text: withDoc(match[1], readDoc(text, match.index)) });
  for (const match of text.matchAll(CLASS_EXPORT)) {
    const end = text.indexOf('\n}', match.index);
    const body = text.slice(match.index, end < 0 ? undefined : end);
    const methods = [...body.matchAll(PUBLIC_METHOD)].map(
      method => `${method[1]}(${listParameters(method[2])})`
    );
    lines.push({
      index: match.index,
      text: withDoc(`class ${match[1]} { ${methods.join(', ')} }`, readDoc(text, match.index)),
    });
  }
  const types = [...text.matchAll(TYPE_EXPORT)].map(match =>
    match[1] === 'enum' ? `enum ${match[2]}` : match[2]
  );
  const sorted = lines
    .sort((left, right) => left.index - right.index)
    .map(line => `  ${line.text}`);
  return types.length ? [...sorted, `  types: ${types.join(', ')}`] : sorted;
}

/**
 * The index as text: one block per indexed file, in path order.
 * `matches(file)` chooses the files (paths relative to the root, with `/`), `skipped` the folder
 * names never entered, `only` keeps the paths that contain it, and `describe(text, file, root)`
 * may replace the description of a file (null: the usual one).
 */
export function listExports(projectRoot, options) {
  const { matches, skipped = new Set(), only = '', describe = () => null } = options;
  if (!existsSync(projectRoot)) return '';
  const files = walk(projectRoot, { root: projectRoot, skipped })
    .filter(file => matches(file) && file.includes(only))
    .sort();
  return files
    .map(file => {
      const text = readFileSync(join(projectRoot, file), 'utf8');
      const lines = describe(text, file, projectRoot) ?? describeFile(text);
      return lines.length ? [file, ...lines].join('\n') : '';
    })
    .filter(Boolean)
    .join('\n');
}
