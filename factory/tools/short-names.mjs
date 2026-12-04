#!/usr/bin/env node
// Finds one-letter names (FE-CQ-09, BE-CQ-08, QA-CQ-05; run-3, case 56) in a TypeScript project
// and renames each after what it holds: the element of the collection a callback walks
// (`tasks.filter(t => …)` → `task`), the type (`Run` → `run`, `RegExpExecArray` → `match`), the
// role (`catch (e)` → `error`, `sort((a, b) => …)` → `left`, `right`). A rename goes through the
// TypeScript language service (shorthand properties included) and only when the new name is not
// used anywhere in the scope; the rest is listed for a person.
//
// Usage: node tools/short-names.mjs <tsconfig.json> [<tsconfig.json> …] [--write]
// TypeScript is taken from apps/console (the one install of the repository).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';

const require = createRequire(new URL('../apps/console/package.json', import.meta.url));
const ts = require('typescript');

const ALLOWED = new Set(['i', 'j', 'x', 'y', '_']);
const WALKERS = new Set([
  'map',
  'flatMap',
  'filter',
  'some',
  'every',
  'find',
  'findIndex',
  'findLast',
  'forEach',
]);
const KEEPS_ELEMENTS = new Set([
  'filter',
  'sort',
  'slice',
  'concat',
  'reverse',
  'toSorted',
  'flat',
]);
const GENERIC_TYPES = new Set([
  'Array',
  'ReadonlyArray',
  'Object',
  '__type',
  '__object',
  'Promise',
  'Set',
  'Map',
  'Record',
  'Partial',
  'Readonly',
  'Pick',
  'Omit',
  'Iterable',
  'IterableIterator',
  'Function',
]);
const TYPE_NAMES = {
  RegExpExecArray: 'match',
  RegExpMatchArray: 'match',
  HttpErrorResponse: 'error',
  Dirent: 'entry',
  Error: 'error',
};
const RESERVED = new Set([
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'new',
  'null',
  'return',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'let',
  'static',
  'yield',
  'await',
  'interface',
  'package',
  'private',
  'protected',
  'public',
  'arguments',
  'eval',
  'undefined',
  'type',
  'of',
]);

const args = process.argv.slice(2);
const write = args.includes('--write');
const configs = args.filter(arg => arg !== '--write').map(arg => resolve(arg));
if (!configs.length) {
  console.error('usage: node tools/short-names.mjs <tsconfig.json> [...] [--write]');
  process.exit(2);
}

function singular(word) {
  const irregular = { children: 'child', people: 'person', data: 'item', criteria: 'criterion' };
  if (irregular[word]) return irregular[word];
  if (/ies$/.test(word)) return word.replace(/ies$/, 'y');
  if (/(ss|x|ch|sh|us)es$/.test(word)) return word.replace(/es$/, '');
  if (/[^s]s$/.test(word)) return word.slice(0, -1);
  return null;
}

/** The last word of an identifier in camelCase: `openTasks` → `tasks`; `RUN_IDS` → `ids`. */
function lastWord(name) {
  const words = name
    .replace(/_/g, ' ')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/\s+/);
  return (words.at(-1) ?? name).toLowerCase();
}

/** The name of a collection expression: `tasks`, `this.tasks()`, `snap.runs`, `tasks.filter(…)`. */
function collectionName(expr) {
  if (!expr) return null;
  if (ts.isParenthesizedExpression(expr) || ts.isNonNullExpression(expr) || ts.isAsExpression(expr))
    return collectionName(expr.expression);
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text;
  if (ts.isElementAccessExpression(expr)) return collectionName(expr.expression);
  if (ts.isCallExpression(expr)) {
    const callee = expr.expression;
    if (ts.isPropertyAccessExpression(callee)) {
      const method = callee.name.text;
      if (KEEPS_ELEMENTS.has(method)) return collectionName(callee.expression);
      if (method === 'matchAll') return 'matches';
      if (method === 'keys' && /^Object$/.test(callee.expression.getText())) return 'keys';
      if (method === 'values' && /^Object$/.test(callee.expression.getText()))
        return collectionName(expr.arguments[0]);
      if (method === 'split') return 'parts';
      if (expr.arguments.length === 0) return method; // signal or getter: this.tasks()
      if (method === 'all') return 'rows'; // statement.all(…)
    }
    if (ts.isIdentifier(callee) && expr.arguments.length === 0) return callee.text;
  }
  return null;
}

function elementName(expr) {
  const name = collectionName(expr);
  if (!name) return null;
  const word = lastWord(name);
  return singular(word) ?? (word.endsWith('list') ? word.replace(/list$/, '') || null : null);
}

function typeName(checker, node) {
  let type = checker.getTypeAtLocation(node);
  if (type.isUnion()) {
    const defined = type.types.filter(
      part => !(part.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))
    );
    if (defined.length === 1) type = defined[0];
  }
  const symbol = type.aliasSymbol ?? type.getSymbol();
  const name = symbol?.getName();
  if (name && TYPE_NAMES[name]) return TYPE_NAMES[name];
  if (name && !GENERIC_TYPES.has(name) && /^[A-Z]/.test(name)) {
    // The last word of the type: ApiOperationViewModel → operation, HttpRequest → request.
    const base = name.replace(/(ViewModel|Model|Like|Props|Info)$/, '') || name;
    return lastWord(base);
  }
  if (/^(Readonly<)?Record<string, unknown>>?$/.test(checker.typeToString(type))) return 'data';
  if (type.flags & ts.TypeFlags.StringLike) return 'text';
  if (type.flags & ts.TypeFlags.NumberLike) return 'value';
  if (type.flags & ts.TypeFlags.BooleanLike) return 'flag';
  return null;
}

const MAKERS = /^(?:create|get|build|make|load|read|find|new|open|parse|start|require)([A-Z]\w*)$/;

/** The name a factory function gives what it makes: createFactory → factory. */
function madeName(callee) {
  const made = MAKERS.exec(callee)?.[1];
  return made ? made.charAt(0).toLowerCase() + made.slice(1) : null;
}

function madeBy(init) {
  let expr = init;
  while (
    ts.isAwaitExpression(expr) ||
    ts.isParenthesizedExpression(expr) ||
    ts.isAsExpression(expr) ||
    ts.isNonNullExpression(expr)
  )
    expr = expr.expression;
  if (!ts.isCallExpression(expr)) return null;
  const callee = ts.isPropertyAccessExpression(expr.expression)
    ? expr.expression.name.text
    : expr.expression.getText();
  // harness(root) → harness: a function named by the noun it returns.
  return madeName(callee) ?? (/^[a-z]+$/.test(callee) && callee.length > 2 ? callee : null);
}

/** The name a type annotation suggests: Factory → factory, ReturnType<typeof createFactory> → factory. */
function annotationName(type) {
  const text = type.getText();
  const returned = /^ReturnType<typeof (\w+)>$/.exec(text)?.[1];
  if (returned) return madeName(returned);
  if (!ts.isTypeReferenceNode(type) || type.typeArguments?.length) return null;
  const name = type.typeName.getText().split('.').pop();
  if (!name || GENERIC_TYPES.has(name) || TYPE_NAMES[name]) return TYPE_NAMES[name] ?? null;
  return lastWord(name.replace(/(ViewModel|Model|Like|Props|Info)$/, '') || name);
}

/** Candidate names for one declaration, best first. */
function candidates(checker, decl, nameNode) {
  const out = [];
  const parent = decl.parent;
  // catch (e)
  if (ts.isCatchClause(parent)) out.push('error');
  // Callback parameter: tasks.filter(t => …), list.sort((a, b) => …), reduce((n, g) => …)
  const fn = ts.isParameter(decl) ? decl.parent : null;
  const call = fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) ? fn.parent : null;
  if (call && ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression)) {
    const method = call.expression.name.text;
    const index = fn.parameters.indexOf(decl);
    const element = elementName(call.expression.expression);
    if ((method === 'sort' || method === 'toSorted') && fn.parameters.length === 2)
      out.push(index === 0 ? 'left' : 'right');
    if (method === 'reduce' && index === 0) out.push('total', 'result');
    if (method === 'reduce' && index === 1 && element) out.push(element);
    if (WALKERS.has(method) && index === 0 && element) out.push(element);
    if (WALKERS.has(method) && index === 1) out.push('index');
    if (method === 'replace' && index === 0) out.push('found');
    if (method === 'then' && /\bimport\s*\(/.test(call.expression.expression.getText()))
      out.push('module');
  }
  // [k, v] of Object.entries(…)
  if (ts.isBindingElement(decl) && ts.isArrayBindingPattern(parent)) {
    const position = parent.elements.indexOf(decl);
    const holder = parent.parent;
    const source = ts.isParameter(holder) ? holder.parent?.parent?.expression?.expression : null;
    const fromEntries = source && /entries$/.test(source.getText());
    if (fromEntries || parent.elements.length === 2) out.push(position === 0 ? 'key' : 'value');
  }
  // for (const t of tasks)
  if (ts.isVariableDeclaration(decl) && ts.isVariableDeclarationList(parent)) {
    const loop = parent.parent;
    if (ts.isForOfStatement(loop)) {
      const element = elementName(loop.expression);
      if (element) out.push(element);
    }
  }
  // new Promise((resolve, reject) => …)
  if (fn && ts.isNewExpression(fn.parent ?? {}) && fn.parent.expression.getText() === 'Promise')
    out.push(fn.parameters.indexOf(decl) === 0 ? 'resolve' : 'reject');
  // f: Factory, f: ReturnType<typeof createFactory>
  const annotated = decl.type ? annotationName(decl.type) : null;
  if (annotated) out.push(annotated);
  // const f = createFactory(…), const f = await getFactory()
  const made = ts.isVariableDeclaration(decl) && decl.initializer ? madeBy(decl.initializer) : null;
  if (made) out.push(made);
  const byType = typeName(checker, nameNode);
  if (byType) out.push(byType);
  out.push('item', 'value', 'entry');
  return [...new Set(out)].filter(name => name.length > 1 && !RESERVED.has(name));
}

/** The node whose text a declaration's name is visible in. */
function scopeOf(decl) {
  let node = decl.parent;
  if (ts.isCatchClause(node)) return node;
  while (
    node &&
    !ts.isFunctionLike(node) &&
    !ts.isBlock(node) &&
    !ts.isSourceFile(node) &&
    !ts.isForOfStatement(node) &&
    !ts.isForStatement(node) &&
    !ts.isForInStatement(node)
  )
    node = node.parent;
  if (ts.isParameter(decl) || (ts.isBindingElement(decl) && ts.isParameter(rootOf(decl))))
    return ts.isFunctionLike(decl.parent) ? decl.parent : (functionOf(decl) ?? node);
  return node;
}

function rootOf(node) {
  let current = node;
  while (
    ts.isBindingElement(current) ||
    ts.isArrayBindingPattern(current) ||
    ts.isObjectBindingPattern(current)
  )
    current = current.parent;
  return current;
}

function functionOf(node) {
  let current = node.parent;
  while (current && !ts.isFunctionLike(current)) current = current.parent;
  return current;
}

/** A property name (`run.task`, `{ task: … }`) is not a variable: a new name may equal it. */
function isPropertyName(node) {
  const parent = node.parent;
  if (!parent) return false;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return true;
  if (
    (ts.isPropertyAssignment(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isMethodSignature(parent)) &&
    parent.name === node
  )
    return true;
  return ts.isBindingElement(parent) && parent.propertyName === node;
}

function identifiersIn(node, names = new Set()) {
  if (ts.isIdentifier(node) && !isPropertyName(node)) names.add(node.text);
  // forEachChild stops at the first truthy result: the callback returns nothing.
  ts.forEachChild(node, child => {
    identifiersIn(child, names);
  });
  return names;
}

const report = [];
let renamed = 0;
for (const configPath of configs) {
  const config = ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: diagnostic => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    }
  );
  const files = new Map(config.fileNames.map(file => [file, readFileSync(file, 'utf8')]));
  const versions = new Map();
  const host = {
    getScriptFileNames: () => [...files.keys()],
    getScriptVersion: file => String(versions.get(file) ?? 0),
    getScriptSnapshot: file => {
      const text = files.get(file) ?? (ts.sys.fileExists(file) ? ts.sys.readFile(file) : undefined);
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => dirname(configPath),
    getCompilationSettings: () => config.options,
    getDefaultLibFileName: options => ts.getDefaultLibFilePath(options),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
  };
  const service = ts.createLanguageService(host, ts.createDocumentRegistry());

  for (const file of files.keys()) {
    if (file.includes('node_modules') || file.endsWith('.d.ts')) continue;
    // One rename at a time per file: positions move after each.
    for (let guard = 0; guard < 500; guard++) {
      const program = service.getProgram();
      const checker = program.getTypeChecker();
      const source = program.getSourceFile(file);
      const found = [];
      const visit = node => {
        const named =
          (ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isBindingElement(node)) &&
          node.name &&
          ts.isIdentifier(node.name);
        if (named && node.name.text.length === 1 && !ALLOWED.has(node.name.text)) found.push(node);
        ts.forEachChild(node, visit);
      };
      visit(source);
      const next = found.find(
        decl => !report.some(entry => entry.file === file && entry.pos === decl.name.getStart())
      );
      if (!next) break;
      const scope = scopeOf(next);
      const used = identifiersIn(scope);
      const choice = candidates(checker, next, next.name).find(name => !used.has(name));
      const where = `${relative(process.cwd(), file)}:${source.getLineAndCharacterOfPosition(next.name.getStart()).line + 1}`;
      if (!choice) {
        report.push({
          file,
          pos: next.name.getStart(),
          line: `${where}  ${next.name.text}: no free name`,
        });
        continue;
      }
      const locations = service.findRenameLocations(file, next.name.getStart(), false, false, {
        providePrefixAndSuffixTextForRename: true,
      });
      if (!locations?.length || locations.some(location => location.fileName !== file)) {
        report.push({
          file,
          pos: next.name.getStart(),
          line: `${where}  ${next.name.text}: used in other files`,
        });
        continue;
      }
      let text = files.get(file);
      for (const location of [...locations].sort(
        (left, right) => right.textSpan.start - left.textSpan.start
      )) {
        const { start, length } = location.textSpan;
        text =
          text.slice(0, start) +
          (location.prefixText ?? '') +
          choice +
          (location.suffixText ?? '') +
          text.slice(start + length);
      }
      files.set(file, text);
      versions.set(file, (versions.get(file) ?? 0) + 1);
      renamed++;
      if (!write)
        report.push({ file, pos: -renamed, line: `${where}  ${next.name.text} → ${choice}` });
    }
    if (write && versions.get(file)) writeFileSync(file, files.get(file));
  }
}

for (const entry of report) console.log(entry.line);
console.log(
  `${renamed} renamed${write ? '' : ' (dry run: --write to apply)'}, ${report.filter(entry => entry.pos >= 0).length} left for a person`
);
