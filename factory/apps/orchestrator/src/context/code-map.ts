// What main already has, for an executor before it writes (run-4, case 43): duplication was the
// most frequent major review finding because an agent could not see the helpers, services and
// components earlier tasks had merged. The map lists each file's exports — functions with their
// parameters, classes with their public methods, enums with their members — in a few tokens per
// file, so the agent reuses or extends them instead of writing a second copy.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export interface CodeMapOptions {
  /** The product repository on main. */
  readonly productRoot: string;
  /** Repository-relative root of the layer (stack.yaml → paths.root). */
  readonly layerRoot: string;
  /** Test files, matched against repository-relative paths (stack.yaml → testFilePattern). */
  readonly testFilePattern: RegExp;
}

/** Folders that hold no source an agent reuses. */
const SKIPPED_FOLDERS = new Set([
  'node_modules',
  'dist',
  'coverage',
  'reports',
  'test-results',
  'playwright-report',
  'migrations',
  'generated',
  '.angular',
]);
const SOURCE_FILE = /\.ts$/;
const DECLARATION_FILE = /\.d\.ts$/;
/** A map beyond this many characters (≈ 2.5k tokens) drops its details, then its last files. */
const MAX_MAP_CHARACTERS = 10_000;
const MAX_ENUM_MEMBERS = 8;

const EXPORTED_FUNCTION =
  /^export\s+(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)\s*(?:<[^>(]*>)?\(([^)]*)\)/gm;
const EXPORTED_ARROW =
  /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?\(([^)]*)\)\s*(?::[^=]+)?=>/gm;
const EXPORTED_CONSTANT =
  /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=(?!\s*(?:async\s+)?\([^)]*\)\s*(?::[^=]+)?=>)/gm;
const EXPORTED_CLASS = /^export\s+(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)[^{]*\{([\s\S]*?)^\}/gm;
const EXPORTED_ENUM = /^export\s+(?:const\s+)?enum\s+([A-Za-z_$][\w$]*)\s*\{([^}]*)\}/gm;
const EXPORTED_TYPE = /^export\s+(?:type|interface)\s+([A-Za-z_$][\w$]*)/gm;
/** A public method at the class body's own indentation: not private, protected, a hook or the constructor. */
const PUBLIC_METHOD =
  /^ {2}(?:(?:async|static|override)\s+)*(?!(?:constructor|private|protected|get|set)\b)(?!ng[A-Z])([a-z][\w$]*)\s*(?:<[^>(]*>)?\(/gm;
const ENUM_MEMBER = /^\s*([A-Za-z_$][\w$]*)\s*=/gm;

const toPosix = (path: string): string => path.split(sep).join('/');

const OPENING_BRACKETS = new Set(['<', '(', '[', '{']);
const CLOSING_BRACKETS = new Set(['>', ')', ']', '}']);

/** Splits at the commas outside brackets: `a: Record<string, unknown>, b` → two parts. */
function splitTopLevel(text: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const character of text) {
    if (OPENING_BRACKETS.has(character)) depth++;
    if (CLOSING_BRACKETS.has(character)) depth--;
    if (character === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += character;
  }
  return parts;
}

/** The parameter names of a signature: `(checkIn: string, nights = 1)` → `checkIn, nights`. */
const listParameterNames = (parameters: string): string =>
  splitTopLevel(parameters)
    .map(parameter => parameter.trim().split(/[\s:=?]/)[0] ?? '')
    .filter(Boolean)
    .join(', ');

const listMatches = (text: string, pattern: RegExp): RegExpMatchArray[] => [
  ...text.matchAll(pattern),
];

function describeClass(name: string, body: string): string {
  const methods = listMatches(body, PUBLIC_METHOD).map(match => match[1]);
  return methods.length ? `class ${name} { ${methods.join(', ')} }` : `class ${name}`;
}

function describeEnum(name: string, body: string): string {
  const members = listMatches(body, ENUM_MEMBER).map(match => match[1]);
  const shown = members.slice(0, MAX_ENUM_MEMBERS);
  const more = members.length > shown.length ? ', …' : '';
  return `enum ${name} { ${shown.join(', ')}${more} }`;
}

/** The exports of one source file in one line of names; types are named, values are detailed. */
export function describeExports(text: string): string[] {
  return [
    ...listMatches(text, EXPORTED_FUNCTION).map(
      match => `${match[1]}(${listParameterNames(match[2] ?? '')})`
    ),
    ...listMatches(text, EXPORTED_ARROW).map(
      match => `${match[1]}(${listParameterNames(match[2] ?? '')})`
    ),
    ...listMatches(text, EXPORTED_CONSTANT).map(match => match[1] ?? ''),
    ...listMatches(text, EXPORTED_CLASS).map(match =>
      describeClass(match[1] ?? '', match[2] ?? '')
    ),
    ...listMatches(text, EXPORTED_ENUM).map(match => describeEnum(match[1] ?? '', match[2] ?? '')),
    ...listMatches(text, EXPORTED_TYPE).map(match => `type ${match[1]}`),
  ];
}

const isSourceFile = (name: string): boolean =>
  SOURCE_FILE.test(name) && !DECLARATION_FILE.test(name);

/** The source files under a folder, in a stable order; folders without reusable source are skipped. */
function listSourceFiles(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .sort()
    .flatMap(name => {
      const path = join(folder, name);
      if (!statSync(path).isDirectory()) return isSourceFile(name) ? [path] : [];
      return SKIPPED_FOLDERS.has(name) ? [] : listSourceFiles(path);
    });
}

/** Without details: only the names, `addDays`, `SessionService`, `AppRoute`. */
const dropDetails = (line: string): string =>
  line.replace(/\([^)]*\)/g, '').replace(/ \{[^}]*\}/g, '');

/**
 * Shared code (`core/`, `shared/`, QA's `support/`): what an agent must reuse, so it is never cut
 * for room (run-8: the map stopped at the alphabet's end, after `core/` and `feature/`, and the
 * frontend agent saw none of the ~120 files of `shared/`; QA lost 26 files of `support/`).
 */
const SHARED_CODE = /(^|\/)(core|shared|support)\//;

const measure = (lines: readonly string[]): number => lines.join('\n').length;

/** Lines that fit a budget: full ones, then names only, then as many files as fit. */
function fitLines(lines: readonly string[], budget: number): string[] {
  if (measure(lines) <= budget) return [...lines];
  const short = lines.map(dropDetails);
  if (measure(short) <= budget) return short;
  const kept: string[] = [];
  for (const line of short) if (measure([...kept, line]) <= budget) kept.push(line);
  return [...kept, `… ${short.length - kept.length} more files: search them with grep`];
}

/** Shared code first and whole (names only if it must), then the rest in the room left. */
function fitBudget(lines: readonly string[]): string[] {
  if (measure(lines) <= MAX_MAP_CHARACTERS) return [...lines];
  const shared = lines.filter(line => SHARED_CODE.test(line));
  const rest = lines.filter(line => !SHARED_CODE.test(line));
  const sharedFit = measure(shared) <= MAX_MAP_CHARACTERS ? shared : shared.map(dropDetails);
  const room = Math.max(0, MAX_MAP_CHARACTERS - measure(sharedFit));
  return [...sharedFit, ...fitLines(rest, room)];
}

/**
 * The code map of a layer on main: one line per source file with what it exports, tests,
 * migrations and generated files left out. Empty when the layer has no source yet.
 */
export function buildCodeMap(options: CodeMapOptions): string {
  const layer = join(options.productRoot, options.layerRoot);
  const lines = listSourceFiles(layer)
    .filter(file => !options.testFilePattern.test(toPosix(relative(options.productRoot, file))))
    .map(file => ({
      file: toPosix(relative(layer, file)),
      exports: describeExports(readFileSync(file, 'utf8')),
    }))
    .filter(entry => entry.exports.length > 0)
    .map(entry => `${entry.file}: ${entry.exports.join(', ')}`);
  if (!lines.length) return '';
  return [
    `# Code map of main (${options.layerRoot}/)`,
    'What earlier tasks already merged, one file per line. Before you write a function, a component or a helper, find it here and reuse or extend it; read a file before you change it. Tests, migrations and generated files are left out.',
    '',
    ...fitBudget(lines),
  ].join('\n');
}
