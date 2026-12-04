// The import graph of a TypeScript source tree, for the module-boundary and cycle checks of every
// TS stack (run-3 review, case 71). One regular expression per import line missed path aliases
// other than the two it knew, barrels that re-export another module, `export … from` and cycles.
// Here every import is resolved to a file (relative, or through tsconfig "paths" with "extends"),
// re-exports are followed through barrels, and files that import each other are reported as one
// cycle. Dependency-free on purpose: the checks run in the product without installing anything.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';

/** How a file reaches another one. */
export const ImportKind = Object.freeze({
  /** `import … from`, `import './x'`: loaded with the importing file. */
  Static: 'static',
  /** `export … from`: a barrel hands the other module on. */
  Reexport: 'reexport',
  /** `import('./x')`: loaded later (lazy routes), so it never closes a load cycle. */
  Dynamic: 'dynamic',
});

/** What an import or re-export names: `x`, `{ a, b }`, `* as ns`, `x, { a }` (nothing else precedes `from`). */
const CLAUSE = String.raw`(?:[\w$]+\s*,\s*)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\}|[\w$]+)`;
const STATIC_FORM = new RegExp(
  String.raw`^[ \t]*(import|export)\s+(type\s+)?(${CLAUSE})\s*from\s*['"]([^'"]+)['"]`,
  'gm'
);
const SIDE_EFFECT_FORM = /^[ \t]*import\s*['"]([^'"]+)['"]/gm;
const DYNAMIC_FORM = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
const TYPE_MEMBER = /^type\s/;
const COMMENT_OR_STRING =
  /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const TRAILING_COMMA = /,(\s*[}\]])/g;
const RESOLVED_ENDINGS = [
  '',
  '.ts',
  '.tsx',
  '.mts',
  '.d.ts',
  '/index.ts',
  '/index.tsx',
  '/index.mts',
];
const WILDCARD = '*';
const MAX_EXTENDS = 10;

/** Text with comments blanked; strings and line numbers kept. */
export function blankComments(text) {
  return text.replace(COMMENT_OR_STRING, (match, quoted) => quoted ?? match.replace(/[^\n]/g, ' '));
}

const countLine = (text, index) => text.slice(0, index).split('\n').length;

/** `{ type A, type B }`: every named member is a type, so nothing is loaded. */
function isTypeOnlyClause(clause) {
  const members = /^\{([^}]*)\}$/.exec(clause.trim())?.[1];
  if (members === undefined) return false;
  const names = members
    .split(',')
    .map(member => member.trim())
    .filter(Boolean);
  return names.length > 0 && names.every(name => TYPE_MEMBER.test(name));
}

function readStaticForm(text, match) {
  const [, keyword, typeKeyword, clause, spec] = match;
  return {
    spec,
    line: countLine(text, match.index),
    kind: keyword === 'export' ? ImportKind.Reexport : ImportKind.Static,
    typeOnly: Boolean(typeKeyword) || isTypeOnlyClause(clause),
  };
}

/** Every module a file names: static, side-effect, re-export and dynamic imports, with their lines. */
export function readImports(source) {
  const text = blankComments(source);
  return [
    ...[...text.matchAll(STATIC_FORM)].map(match => readStaticForm(text, match)),
    ...[...text.matchAll(SIDE_EFFECT_FORM)].map(match => ({
      spec: match[1],
      line: countLine(text, match.index),
      kind: ImportKind.Static,
      typeOnly: false,
    })),
    ...[...text.matchAll(DYNAMIC_FORM)].map(match => ({
      spec: match[1],
      line: countLine(text, match.index),
      kind: ImportKind.Dynamic,
      typeOnly: false,
    })),
  ].sort((first, second) => first.line - second.line);
}

/** tsconfig.json is JSON with comments and trailing commas. */
export function parseJsonWithComments(text) {
  return JSON.parse(blankComments(text).replace(TRAILING_COMMA, '$1'));
}

function readConfigChain(file) {
  const chain = [];
  let current = file;
  while (current && existsSync(current) && chain.length < MAX_EXTENDS) {
    const config = parseJsonWithComments(readFileSync(current, 'utf8'));
    chain.unshift({ dir: dirname(current), options: config.compilerOptions ?? {} });
    const parent = typeof config.extends === 'string' ? config.extends : null;
    current = parent?.startsWith('.') ? resolve(dirname(current), parent) : null;
  }
  return chain;
}

function buildAlias(pattern, targets, baseDir) {
  const wildcard = pattern.endsWith(WILDCARD);
  return {
    prefix: wildcard ? pattern.slice(0, -WILDCARD.length) : pattern,
    wildcard,
    targets: targets.map(target => resolve(baseDir, target)),
  };
}

/**
 * The path aliases of a tsconfig: its "paths" (relative to "baseUrl" or to the file that declares
 * them), following relative "extends"; the nearest file wins. Empty without a tsconfig.
 */
export function readPathAliases(tsconfigFile) {
  let paths = {};
  let baseDir = dirname(tsconfigFile);
  for (const { dir, options } of readConfigChain(tsconfigFile)) {
    if (options.paths) {
      paths = options.paths;
      baseDir = options.baseUrl ? resolve(dir, options.baseUrl) : dir;
    } else if (options.baseUrl) baseDir = resolve(dir, options.baseUrl);
  }
  return Object.entries(paths).map(([pattern, targets]) => buildAlias(pattern, targets, baseDir));
}

function expandAlias(aliases, spec) {
  return aliases
    .filter(alias => (alias.wildcard ? spec.startsWith(alias.prefix) : spec === alias.prefix))
    .flatMap(alias =>
      alias.targets.map(target =>
        alias.wildcard ? target.replace(WILDCARD, spec.slice(alias.prefix.length)) : target
      )
    );
}

const isExistingFile = path => existsSync(path) && statSync(path).isFile();

function listCandidates(base) {
  const withoutJs = base.replace(/\.js$/, '');
  return [...RESOLVED_ENDINGS.map(ending => base + ending), withoutJs + '.ts'];
}

/** Resolves an import to an existing file: relative, absolute or through an alias; null for a package. */
export function createModuleResolver({ aliases = [], isFile = isExistingFile } = {}) {
  return (fromFile, spec) => {
    const local = spec.startsWith('.') || isAbsolute(spec);
    const bases = local ? [resolve(dirname(fromFile), spec)] : expandAlias(aliases, spec);
    return bases.flatMap(listCandidates).find(isFile) ?? null;
  };
}

/** file → its imports, each with the file it resolves to (null: a package or a missing file). */
export function buildImportGraph({ files, read, resolveModule }) {
  return new Map(
    files.map(file => [
      file,
      readImports(read(file)).map(entry => ({ ...entry, target: resolveModule(file, entry.spec) })),
    ])
  );
}

/** A file and everything its barrels re-export, transitively: what an import of it really reaches. */
export function listReachedFiles(graph, file) {
  const reached = [file];
  for (let index = 0; index < reached.length; index++) {
    const reexported = (graph.get(reached[index]) ?? [])
      .filter(entry => entry.kind === ImportKind.Reexport && entry.target)
      .map(entry => entry.target);
    reached.push(...reexported.filter(target => !reached.includes(target)));
  }
  return reached;
}

/** An import that loads its target with the importing file (cycles count only these). */
const isLoadEdge = (graph, entry) =>
  entry.kind !== ImportKind.Dynamic && !entry.typeOnly && graph.has(entry.target);

/** Tarjan: groups of files that all reach each other through load edges. */
class StrongComponents {
  constructor(graph) {
    this.graph = graph;
    this.counter = 0;
    this.order = new Map();
    this.lowest = new Map();
    this.stack = [];
    this.onStack = new Set();
    this.components = [];
  }

  findAll() {
    for (const file of this.graph.keys()) if (!this.order.has(file)) this.visit(file);
    return this.components;
  }

  visit(file) {
    this.order.set(file, this.counter);
    this.lowest.set(file, this.counter);
    this.counter++;
    this.stack.push(file);
    this.onStack.add(file);
    for (const entry of this.graph.get(file).filter(edge => isLoadEdge(this.graph, edge)))
      this.follow(file, entry.target);
    if (this.lowest.get(file) === this.order.get(file))
      this.components.push(this.popComponent(file));
  }

  follow(file, target) {
    if (!this.order.has(target)) {
      this.visit(target);
      this.lower(file, this.lowest.get(target));
    } else if (this.onStack.has(target)) this.lower(file, this.order.get(target));
  }

  lower(file, value) {
    this.lowest.set(file, Math.min(this.lowest.get(file), value));
  }

  popComponent(file) {
    const component = [];
    let member = null;
    while (member !== file) {
      member = this.stack.pop();
      this.onStack.delete(member);
      component.push(member);
    }
    return component;
  }
}

/** The shortest way from `start` back to itself inside one component: [{ file, entry }]. */
function traceShortestCycle(graph, component, start) {
  const members = new Set(component);
  const previous = new Map();
  const queue = [start];
  for (let index = 0; index < queue.length; index++) {
    const file = queue[index];
    const next = graph
      .get(file)
      .filter(entry => isLoadEdge(graph, entry) && members.has(entry.target));
    const back = next.find(entry => entry.target === start);
    if (back) return [...unwindPath(previous, file), { file, entry: back }];
    for (const entry of next.filter(candidate => !previous.has(candidate.target))) {
      previous.set(entry.target, { file, entry });
      queue.push(entry.target);
    }
  }
  return [];
}

function unwindPath(previous, file) {
  const steps = [];
  for (let step = previous.get(file); step; step = previous.get(step.file)) steps.unshift(step);
  return steps;
}

const importsItself = (graph, file) =>
  graph.get(file).some(entry => entry.target === file && isLoadEdge(graph, entry));

/**
 * Files that load each other (type-only and dynamic imports do not count): one cycle per group,
 * starting at its first file in sorted order, as [{ file, entry }] steps back to that file.
 */
export function findImportCycles(graph) {
  return new StrongComponents(graph)
    .findAll()
    .filter(component => component.length > 1 || importsItself(graph, component[0]))
    .map(component => traceShortestCycle(graph, component, [...component].sort()[0]))
    .filter(cycle => cycle.length > 0)
    .sort((first, second) => first[0].file.localeCompare(second[0].file));
}

/** Reads the aliases of `<projectRoot>/tsconfig.json`, or the stack's defaults when it declares none. */
export function readProjectAliases(projectRoot, defaults = {}) {
  const tsconfig = join(projectRoot, 'tsconfig.json');
  const declared = existsSync(tsconfig) ? readPathAliases(tsconfig) : [];
  if (declared.length) return declared;
  return Object.entries(defaults).map(([pattern, targets]) =>
    buildAlias(pattern, targets, projectRoot)
  );
}

/** `a.ts → b.ts → a.ts`: the files of a cycle, back to the first, named by `nameOf`. */
export function describeCycle(cycle, nameOf) {
  return [...cycle.map(step => step.file), cycle[0].file].map(nameOf).join(' → ');
}
