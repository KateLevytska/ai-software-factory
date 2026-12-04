// Code-quality checks shared by the TypeScript stacks (FE-CQ, BE-CQ, QA-CQ; run-3, cases 49–53).
// Text-based like the stacks' own checks: fast, dependency-free, explainable.
// Sources: Clean Code for TypeScript (labs42io), Google TypeScript Style Guide, eslint-plugin-sonarjs.

/** Source without comments, line breaks kept so line numbers stay right. */
export function withoutComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' '))
    .replace(
      /(^|[^:'"`\\])\/\/[^\n]*/g,
      (comment, before) => before + ' '.repeat(comment.length - before.length)
    );
}

export const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/**
 * CQ-01: `export const NAME = { … } as const` objects whose values are all identifier-like strings (no spaces): a closed set of
 * identifiers that belongs in an enum. Texts and labels (`*_TEXT`, `*_LABELS`) are dictionaries.
 */
export function identifierSets(text) {
  const out = [];
  for (const match of text.matchAll(
    /export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*\{([^{}]*)\}\s*as\s+const\s*;/g
  )) {
    const body = withoutComments(match[2]);
    const values = [...body.matchAll(/:\s*(['"`])([^'"`]*)\1\s*,?/g)].map(value => value[2]);
    const entries = body
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean);
    // Texts and labels are dictionaries, not identifier sets (FE-TEXT-01).
    if (/_(TEXT|TEXTS|LABELS?|MESSAGES?|TITLES?)$/.test(match[1])) continue;
    if (!values.length || values.length !== entries.length) continue;
    // Identifiers and paths only: words, dashes, slashes, dots, colons (not colours, not sentences).
    if (values.some(value => !/^[A-Za-z0-9_/:.-]*$/.test(value))) continue;
    out.push({ name: match[1], index: match.index });
  }
  return out;
}

/** A value of an identifier set: a word, a path or a key, never a sentence or a colour. */
const IDENTIFIER_VALUE = /^[A-Za-z0-9_/:.-]+$/;
const LITERAL_UNION = /(['"])[^'"\n]*\1(?:\s*\|\s*(['"])[^'"\n]*\2)+/g;
const QUOTED = /(['"])([^'"\n]*)\1/g;
const AS_CONST_TUPLE = /\bconst\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*\[([^\]]*)\]\s*as\s+const\b/g;

/** Property names picked from a type (`Pick<T, 'a' | 'b'>`): keys, not a set of values. */
const KEY_ARGUMENT = /\b(?:Pick|Omit|Exclude|Extract)<[^<>]*,\s*$/;
const LOOK_BEHIND = 200;
const isKeyArgument = (code, index) =>
  KEY_ARGUMENT.test(code.slice(Math.max(0, index - LOOK_BEHIND), index));

const listQuoted = text => [...text.matchAll(QUOTED)].map(match => match[2]);
const isIdentifierList = values =>
  values.length > 1 && values.every(value => IDENTIFIER_VALUE.test(value));
const readsTupleAsUnion = (code, name) =>
  new RegExp(`typeof\\s+${name}\\s*\\)\\s*\\[\\s*number\\s*\\]`).test(code);

/**
 * CQ-01 (run-3 review, case 66): a closed set of identifiers written as a union instead of an
 * enum — string literals joined by `|` (`'pending' | 'paid'`), or a tuple `as const` read as
 * `(typeof NAMES)[number]`. Each finding names the set by its first values.
 */
export function literalUnions(text) {
  const code = withoutComments(text);
  const unions = [...code.matchAll(LITERAL_UNION)]
    .filter(match => isIdentifierList(listQuoted(match[0])) && !isKeyArgument(code, match.index))
    .map(match => ({ name: listQuoted(match[0]).join(' | '), index: match.index }));
  const tuples = [...code.matchAll(AS_CONST_TUPLE)]
    .filter(match => isIdentifierList(listQuoted(match[2])) && readsTupleAsUnion(code, match[1]))
    .map(match => ({ name: match[1], index: match.index }));
  return [...unions, ...tuples].sort((first, second) => first.index - second.index);
}

/** `switch` blocks whose every case only returns a value: a mapping that belongs in a Record. */
export function mappingSwitches(text) {
  const out = [];
  const code = withoutComments(text);
  for (const match of code.matchAll(/\bswitch\s*\(/g)) {
    const open = code.indexOf('{', match.index);
    if (open < 0) continue;
    let depth = 0;
    let end = open;
    for (; end < code.length; end++) {
      if (code[end] === '{') depth++;
      else if (code[end] === '}' && --depth === 0) break;
    }
    const body = code.slice(open + 1, end);
    const clauses = body
      .split(/\b(?:case\s+[^:]+|default)\s*:/)
      .slice(1)
      .map(clause => clause.trim())
      .filter(Boolean);
    if (
      clauses.length >= 2 &&
      clauses.every(
        clause => /^return\b[^;]*;?$/s.test(clause) && !/\breturn\b[\s\S]*\breturn\b/.test(clause)
      )
    )
      out.push({ index: match.index });
  }
  return out;
}

/** CQ-08: skipped or focused tests (`it.skip`, `test.only`, `xit`, `fdescribe` …), with their lines. */
export function skippedTests(text) {
  const code = withoutComments(text);
  return [
    ...code.matchAll(
      /\b(?:(?:it|test|describe)(?:\.describe)?\.(?:skip|only|fixme|todo)|xit|fit|xdescribe|fdescribe)\s*\(/g
    ),
  ].map(match => ({
    line: lineOf(code, match.index),
    call: match[0].replace(/\s*\($/, ''),
  }));
}

/** One-letter names that are allowed: an index, coordinates, an unused parameter (CQ names). */
export const SHORT_NAMES_ALLOWED = new Set(['i', 'j', 'x', 'y', '_']);

/**
 * CQ names (FE-CQ-09): one-letter names a template declares: `@let c = …`, `@for (t of …)`,
 * `@if (x(); as v)`. TypeScript names are checked by ESLint `id-length`.
 */
export function shortTemplateNames(html) {
  const patterns = [
    /@let\s+([A-Za-z_$][\w$]*)\s*=/g,
    /@for\s*\(\s*([A-Za-z_$][\w$]*)\s+of\b/g,
    /[;(]\s*as\s+([A-Za-z_$][\w$]*)\s*\)/g,
  ];
  return patterns
    .flatMap(pattern => [...html.matchAll(pattern)])
    .filter(match => match[1].length === 1 && !SHORT_NAMES_ALLOWED.has(match[1]))
    .map(match => ({ name: match[1], index: match.index }))
    .sort((left, right) => left.index - right.index);
}

/** What makes a function impure: reading the clock, randomness, the outside world, module state. */
const IMPURE = [
  { pattern: /\bDate\.now\s*\(/g, what: 'reads the clock (Date.now())' },
  { pattern: /\bnew\s+Date\s*\(\s*\)/g, what: 'reads the clock (new Date())' },
  { pattern: /\bMath\.random\s*\(/g, what: 'reads randomness (Math.random())' },
  { pattern: /\binject\s*\(/g, what: 'takes a dependency (inject())' },
  { pattern: /\bfetch\s*\(/g, what: 'does input/output (fetch)' },
  {
    pattern: /\bconsole\.(?:log|info|warn|error|debug|trace|table|dir)\s*\(/g,
    what: 'writes to the console',
  },
  { pattern: /\b(?:localStorage|sessionStorage)\b/g, what: 'reads storage' },
  { pattern: /\b(?:document|window)\.\w+/g, what: 'reads the page (document/window)' },
  { pattern: /\bprocess\.env\b/g, what: 'reads the environment (process.env)' },
  { pattern: /^(?:export\s+)?let\s+[A-Za-z_$]/gm, what: 'keeps module state (module-level let)' },
];

/**
 * CQ pure (FE-CQ-10, BE-CQ-09): places in a file of pure functions that read the clock,
 * randomness or the outside world, or keep module state. `only` narrows the kinds checked.
 */
export function impurities(text, only = null) {
  const code = withoutComments(text);
  return IMPURE.filter(rule => !only || only.includes(rule.what))
    .flatMap(rule =>
      [...code.matchAll(rule.pattern)].map(match => ({ what: rule.what, index: match.index }))
    )
    .sort((left, right) => left.index - right.index);
}

/** The clock and randomness only, for code that may do input/output but takes time from a clock. */
export const CLOCK_AND_RANDOMNESS = [
  'reads the clock (Date.now())',
  'reads the clock (new Date())',
  'reads randomness (Math.random())',
];

/**
 * Verbs a function or method name may start with (CQ verbs: FE-CQ-11, BE-CQ-10, QA-CQ-06). A name
 * says what the function does: `findReviewer`, `buildTimings`, `isReady`, `toTask`, `onSubmit`.
 */
export const NAME_VERBS = new Set(
  `get set is has can should was build create make read write load save find list count check validate omit pick
  judge run start stop pause resume apply add remove delete update merge commit publish emit send receive
  handle parse format describe compute measure choose select pick resolve normalize convert map filter sort
  group collect copy clone render show hide open close toggle wait try ensure prepare reset clear init
  register subscribe unsubscribe notify approve reject decide correct record track announce interrupt
  recover schedule execute continue retry review test route complete hand ask finish spawn launch kill
  terminate fail mark note follow probe allocate require locate join split extract strip prepend append
  call fetch post put patch serve listen connect disconnect use accept deny allow block skip defer refresh
  sync heal free stage share restore rename take give push pop insert replace scope claim summarize trace
  verify estimate sum include exclude escape quote encode decode hash sign derive infer match compare diff
  assert expect fix think work increment decrement lock unlock flush reload detect cancel abort calculate
  wrap unwrap visit walk keep drop limit round classify identify explain warn log print to as from plan
  propose present display export import tag label rank prioritize flatten watch observe on install
  report move restart seed migrate release return conclude comment waive pass begin signal define version
  invoke enter dispatch evaluate tokenize interpolate repair revalidate end expand change subtract lint
  generate navigate redirect search sign login logout book reserve pay confirm submit edit refund guard
  intercept provide inject configure bootstrap transform emit focus scroll select clamp pad trim issue translate type upload answer undo prettify`.split(
    /\s+/
  )
);

const FUNCTION_NAMES = [
  /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*[<(]/g,
  // const name = (…) => / async (…) => / param =>
  /\b(?:const|let)\s+([a-z_$][\w$]*)\s*(?::[^=;]+)?=\s*(?:async\s+)?(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[A-Za-z_$][\w$]*)\s*(?::[^=;{]+)?=>/g,
  // class methods: indented `name(…) {` with modifiers, not control flow
  /^[ \t]+(?:(?:public|private|protected|static|async|override|readonly)\s+)*(?!(?:if|for|while|switch|catch|return|constructor|function|get|set|new|typeof|await|super)\b)([a-z_$][\w$]*)\s*(?:<[^>()]*>)?\([^()]*(?:\([^()]*\)[^()]*)*\)\s*(?::\s*[^{;=]+)?\{/gm,
];

/** Names a framework calls by itself: a migration's `up`/`down`, a test runner's `setup`/`teardown`. */
const FRAMEWORK_NAMES = new Set(['up', 'down', 'setup', 'teardown']);

/** The first word of a name in camelCase: `findReviewer` → `find`; `_hidden` → `hidden`. */
const firstWord = name =>
  name
    .replace(/^[_$]+/, '')
    .split(/(?=[A-Z0-9])/)[0]
    .toLowerCase();

/**
 * CQ verbs (FE-CQ-11, BE-CQ-10, QA-CQ-06): functions and methods whose name does not start with a
 * verb (`reviewerFor`, `commandsOf`, `status()`). Angular lifecycle hooks (`ngOnInit`) and framework
 * hooks (`up`, `down`, `setup`, `teardown`) are exempt, and so is a function named after the
 * framework role it plays (`roleSuffixes`: Angular's `authGuard`, `errorInterceptor`, run-4).
 */
export function nounNamedFunctions(text, { roleSuffixes = [] } = {}) {
  const code = withoutComments(text);
  const isRoleName = name => roleSuffixes.some(suffix => name.endsWith(suffix) && name !== suffix);
  return FUNCTION_NAMES.flatMap(pattern => [...code.matchAll(pattern)])
    .map(match => ({ name: match[1], index: match.index + match[0].indexOf(match[1]) }))
    .filter(found => !/^ng[A-Z]/.test(found.name) && !FRAMEWORK_NAMES.has(found.name))
    .filter(found => !isRoleName(found.name))
    .filter(found => !NAME_VERBS.has(firstWord(found.name)))
    .sort((left, right) => left.index - right.index);
}

/** Same-length blanks, so indexes of the masked text stay those of the original. */
const blank = text => text.replace(/[^\n]/g, ' ');

/** Control-flow blocks of an Angular template; `if` and `else if` guard what they hold. */
const BLOCK =
  /@(else\s+if|if|else|for|empty|switch|case|default|defer|placeholder|loading|error)\b[^{}]*\{|\}|<img\b[^>]*>/g;
const GUARDS = new Set(['if', 'else if']);

/**
 * Images that may be missing (FE-PERF-05, run-3 case 69): an `<img>` that is not inside an `@if`
 * on its source, or that does not hide itself when the file fails to load (`(error)`). A missing
 * logo must leave no empty frame.
 */
export function unguardedImages(html) {
  const masked = html
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\{\{[\s\S]*?\}\}/g, blank)
    .replace(/"[^"]*"/g, quoted => `"${blank(quoted.slice(1, -1))}"`);
  const open = [];
  const found = [];
  for (const match of masked.matchAll(BLOCK)) {
    const token = match[0];
    if (token === '}') open.pop();
    else if (token.startsWith('@')) open.push(match[1].replace(/\s+/g, ' '));
    else {
      const guarded = open.some(block => GUARDS.has(block));
      const hides = /\(error\)\s*=/.test(token);
      if (!guarded || !hides) found.push({ index: match.index, guarded, hides });
    }
  }
  return found;
}

/** Strings and template literals blanked, so their brackets and quotes do not count. */
const blankStrings = text =>
  text.replace(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g, literal => literal.replace(/[^\n]/g, ' '));

const OPENING = new Set(['{', '(', '[']);
const CLOSING = new Set(['}', ')', ']']);
const CLASS_START = /\bclass\s+[A-Za-z_$][\w$]*[^{]*\{/g;
const PROPERTY_LINE =
  /^\s*((?:(?:public|private|protected|readonly|static|declare|override|abstract)\s+)*)(#?[A-Za-z_$][\w$]*)[?!]?\s*(?::|=(?!=|>))/;
const WRITABLE_SIGNAL = /=\s*(?:signal|linkedSignal)\s*[<(]/;

/** Index of the `}` that closes the class body opened at `open`. */
function findClassEnd(code, open) {
  let depth = 0;
  for (let index = open; index < code.length; index++) {
    if (OPENING.has(code[index])) depth++;
    else if (CLOSING.has(code[index]) && --depth === 0) return index;
  }
  return code.length;
}

/** The lines of a class body that start a member at the body's own level, with their offsets. */
function listMemberLines(code, open, end) {
  const lines = [];
  let depth = 0;
  let start = open + 1;
  for (let index = open + 1; index < end; index++) {
    if (code[index] === '\n') {
      if (depth === 0) lines.push({ text: code.slice(start, index), index: start });
      start = index + 1;
    }
    if (OPENING.has(code[index]) && depth++ === 0 && code[index] !== '{') continue;
    if (CLOSING.has(code[index])) depth--;
  }
  return lines;
}

/**
 * CQ encapsulation (run-3, case 61): class fields anyone may change — a public field that is not
 * `readonly`, or a public writable signal (expose `.asReadonly()` or a `computed`). Members are
 * private or protected unless a template or another class reads them.
 */
export function publicState(text) {
  const code = blankStrings(withoutComments(text));
  const found = [];
  for (const match of code.matchAll(CLASS_START)) {
    const open = match.index + match[0].length - 1;
    for (const line of listMemberLines(code, open, findClassEnd(code, open))) {
      const property = PROPERTY_LINE.exec(line.text);
      if (!property || /\b(?:private|protected)\b/.test(property[1]) || property[2].startsWith('#'))
        continue;
      const readonly = /\breadonly\b/.test(property[1]);
      const signal = WRITABLE_SIGNAL.test(text.slice(line.index, line.index + line.text.length));
      if (!readonly || signal)
        found.push({
          name: property[2],
          index: line.index + line.text.search(/\S/),
          kind: readonly ? 'signal' : 'mutable',
        });
    }
  }
  return found;
}

/** `export const|function|class|enum … Name`: a value the file hands out (types cost nothing and stay free). */
const DECLARED_EXPORT =
  /^[ \t]*export\s+(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:const\s+enum|function\*?|class|const|let|var|enum)\s+([A-Za-z_$][\w$]*)/gm;
/** `export { a, b as c };` without `from`: local names handed out under their exported names. */
const LISTED_EXPORT = /^[ \t]*export\s*\{([^}]*)\}\s*;?[ \t]*$/gm;
const IDENTIFIER = /[A-Za-z_$][\w$]*/g;

/** The names a file exports itself (re-exports of a barrel and default exports are not its own). */
function readOwnExports(text) {
  const declared = [...text.matchAll(DECLARED_EXPORT)].map(match => ({
    name: match[1],
    index: match.index,
  }));
  const listed = [...text.matchAll(LISTED_EXPORT)].flatMap(match =>
    match[1]
      .split(',')
      .map(member => member.trim())
      .filter(member => member && !member.startsWith('type '))
      .map(member => member.split(/\s+as\s+/).pop())
      .map(name => ({ name, index: match.index }))
  );
  return [...declared, ...listed];
}

/** Every identifier a file mentions (code, templates, strings), comments left out. */
const readIdentifiers = text => new Set(withoutComments(text).match(IDENTIFIER) ?? []);

/** What is wrong with an export: nobody uses it, or a planned use came and the TODO stayed. */
export const ExportProblem = Object.freeze({
  Unused: 'unused',
  StaleTodo: 'stale-todo',
});

/** `// TODO(F-03): used by the booking list`: the later task that will use this export. */
const PLANNED_USE = /\bTODO\s*\(\s*([A-Z]{1,4}-\d+)\s*\)/;
/** Lines that may stand between that comment and the export: comments and decorators. */
const COMMENT_OR_DECORATOR = /^(?:\/\/|\/\*|\*|@)/;

/** The task a TODO on the export line, or in the comments and decorators right above it, names. */
function readPlannedTask(lines, lineIndex) {
  for (let index = lineIndex; index >= 0; index--) {
    const line = lines[index].trim();
    if (index !== lineIndex && !COMMENT_OR_DECORATOR.test(line)) return null;
    const task = PLANNED_USE.exec(line)?.[1];
    if (task) return task;
  }
  return null;
}

/** An export judged against its users: unused without a planned task, or used with a leftover TODO. */
function judgeExport(found, used) {
  if (!used && !found.plannedFor) return ExportProblem.Unused;
  if (used && found.plannedFor) return ExportProblem.StaleTodo;
  return null;
}

/**
 * CQ: exports that no other file mentions (run-4: blocking, FE-CQ-15, BE-CQ-14, QA-CQ-09). `checked`
 * are the files whose exports are judged; `users` every file that may use them (tests and templates
 * included, entry points such as `main.ts` too). A name counts as used when another file mentions it at
 * all, so the check never flags a used export. An export a later task will use carries
 * `// TODO(<task id>)` and passes until that task uses it; then the TODO itself is reported.
 */
export function unusedExports({ checked, users, read }) {
  const mentions = new Map(users.map(file => [file, readIdentifiers(read(file))]));
  const isMentionedOutside = (name, file) =>
    [...mentions].some(([user, names]) => user !== file && names.has(name));
  return checked.flatMap(file => {
    const source = read(file);
    const lines = source.split('\n');
    const text = withoutComments(source);
    return readOwnExports(text)
      .map(found => {
        const line = lineOf(text, found.index);
        return { file, name: found.name, line, plannedFor: readPlannedTask(lines, line - 1) };
      })
      .map(found => ({
        ...found,
        problem: judgeExport(found, isMentionedOutside(found.name, file)),
      }))
      .filter(found => found.problem !== null);
  });
}

/** The finding's message: what to do with an unused export, or with a TODO whose task came. */
export function describeExportProblem(found, rule) {
  if (found.problem === ExportProblem.StaleTodo)
    return `${found.name} is used now: remove its TODO(${found.plannedFor}) (${rule})`;
  return `${found.name} is exported but no other file uses it: drop the export or the code; if a later task will use it, say so above it with // TODO(<task id>): … (${rule})`;
}
