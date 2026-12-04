#!/usr/bin/env node
// Deterministic convention checks of the `qa-playwright` stack: the
// **auto** rules of ../conventions/ that the quality gates do not cover (see
// enforcement.json). Text-based on purpose: fast, dependency-free, explainable.
// Paths in findings are relative to the QA root.
//
// Usage: node run.mjs [--project <QA root, default cwd>] [--json]
//        node run.mjs --helpers [--only <part of a path>] [--project <QA root>]  (the index of support/ and the page objects)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  identifierSets,
  literalUnions,
  nounNamedFunctions,
  publicState,
  unusedExports,
  describeExportProblem,
} from '../../../core/checks/code-quality.mjs';
import {
  SourceKind,
  describeCopy,
  describeRepeat,
  findCopies,
  findRepeatedDefinitions,
} from '../../../core/checks/duplication.mjs';
import {
  buildImportGraph,
  createModuleResolver,
  describeCycle,
  findImportCycles,
  readProjectAliases,
} from '../../../core/checks/import-graph.mjs';
import { listHelpers } from './helpers.mjs';

const SKIP_DIRS = new Set(['node_modules', '.git', 'reports', 'test-results', 'playwright-report']);

const toPosix = p => p.split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.ts')) out.push(full);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const isComment = line => /^\s*(\/\/|\*|\/\*)/.test(line);

/** Matches on non-comment lines only. */
const lineMatches = (ctx, file, re, message) =>
  ctx
    .read(file)
    .split('\n')
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => !isComment(l) && re.test(l))
    .map(({ l, n }) => ({
      file,
      line: n,
      message: typeof message === 'function' ? message(l) : message,
    }));

const ts = ctx => ctx.files.filter(f => /^(api|e2e|support)\//.test(f));
const specs = ctx => ctx.files.filter(f => f.endsWith('.spec.ts'));
const apiSpecs = ctx => specs(ctx).filter(f => f.startsWith('api/'));

/** A request with a literal path: `request.post('/test/users'`, ``api.get(`/hotels/${id}`, ``. */
const REQUEST_CALL = /\.(get|post|put|patch|delete)\(\s*(['"`])([^'"`]+)\2/g;
const EXPORTED_FUNCTION = /export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)\s*=/g;
/** A path as one key: `${API_URL}` and the like before it dropped, every `${…}` in it one placeholder. */
const normalizeRequest = (method, path) =>
  `${method.toUpperCase()} ${path.replace(/^\$\{[^}]+\}/, '').replace(/\$\{[^}]+\}/g, '{}')}`;

/**
 * The set-up routes of test support (`/test/users`, `/test/hotels`, `/test/clock`): a spec never
 * asserts how they fail, so a helper's request written out again is only a copy. A product route
 * may be written out on purpose (a 401 the success-only helper would throw on).
 */
const NAMES_SETUP_ROUTE = /^[A-Z]+ \/?test\/[a-z]/;

/** Every request a helper of support/ makes, by its key, with the helper's name and file. */
function listHelperRequests(ctx) {
  const helpers = new Map();
  for (const file of ctx.files.filter(f => f.startsWith('support/') && f.endsWith('.ts'))) {
    const text = ctx.read(file);
    const exports = [...text.matchAll(EXPORTED_FUNCTION)].map(m => ({
      name: m[1] ?? m[2],
      index: m.index,
    }));
    for (const call of text.matchAll(REQUEST_CALL)) {
      const owner = exports.filter(e => e.index < call.index).at(-1);
      const key = normalizeRequest(call[1], call[3]);
      if (owner && NAMES_SETUP_ROUTE.test(key) && !helpers.has(key))
        helpers.set(key, { name: owner.name, file });
    }
  }
  return helpers;
}

/** A top-level definition: a constant, a function, a class, a type (exported or not). */
const TOP_LEVEL_DEFINITION =
  /^(export\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const\s+enum|const|let|class|enum|type|interface)\s+([A-Za-z_$][\w$]*)/gm;

/** Every top-level definition of the QA files, by name: file, line and whether it is exported. */
function listTopLevelDefinitions(ctx) {
  const byName = new Map();
  for (const file of ts(ctx)) {
    const text = ctx.read(file);
    for (const match of text.matchAll(TOP_LEVEL_DEFINITION)) {
      const place = { file, line: lineOf(text, match.index), exported: Boolean(match[1]) };
      byName.set(match[2], [...(byName.get(match[2]) ?? []), place]);
    }
  }
  return byName;
}

/** Text of a call starting at `index` up to its matching closing parenthesis. */
function callText(text, index) {
  let depth = 0;
  for (let i = text.indexOf('(', index); i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(index, i + 1);
  }
  return text.slice(index);
}

/** test('title', …) calls (not test.describe / test.step / test.skip …). */
const testCalls = (ctx, f) =>
  [...ctx.read(f).matchAll(/(?<![.\w])test\(\s*(['"`])(.*?)\1/g)].map(m => ({
    title: m[2],
    line: lineOf(ctx.read(f), m.index),
    call: callText(ctx.read(f), m.index),
  }));

/** A call that moves the product's clock: the route itself or the helpers that call it. */
const CLOCK_MOVE = /test\/clock|\bsetClock\(|\brunWithPinnedClock\(|\bpinClock\b/;

const TASK_AC_TS = /^[A-Z]-\d{2} AC-\d+: \S/;

/** Where code shared by two tests belongs (QA-CQ-10, QA-CQ-11). */
const QA_SHARED_HOME =
  'a helper in support/ or a page object method; the same check over several inputs is one table-driven loop';
/** A test repeats its arrange steps on purpose: only a longer run is a copy (QA-CQ-10). */
const QA_COPY_THRESHOLDS = { [SourceKind.Script]: { minTokens: 75, minLines: 6, minNames: 15 } };
/** Each fixture file extends and re-exports Playwright's `test` and `expect`. */
const PLAYWRIGHT_EXPORTS = ['test', 'expect'];

/** Sleeping through timers/promises hides a fixed wait behind an alias (QA-DATA-05). */
const TIMERS_PROMISES = /from\s+['"](?:node:)?timers\/promises['"]/;
/** A whole e-mail address written as a literal: every run sends the same one (QA-DATA-06). */
const EMAIL_LITERAL = /(['"])[\w.+-]+@[\w-]+(?:\.[\w-]+)+\1/;
/** Test data built when the module loads: shared by every test of the worker (QA-DATA-06). */
const MODULE_LEVEL_DATA = /^(?:export\s+)?const\s+\w+\s*=\s*(?:build|generate|create)[A-Z]\w*\(/;
/** A call that creates test data through test support (not its cleanup, sweep or clock) (QA-DATA-07). */
const CREATES_TEST_DATA =
  /\.post\(\s*['"`]\/?test(?:-support)?\/(?!cleanup\b|sweep\b|clock\b)[\w/-]+['"`]/;
/** The cleanup a fixture's teardown calls with what the test made (QA-DATA-07). */
const CLEANUP_CALL = /['"`]\/?test(?:-support)?\/cleanup['"`]/;
/**
 * Statuses whose body is the point: the problem of a 409 or 422, the created resource of a 201 (QA-API-02),
 * alone (`.toBe(409)`) or among others (`.toEqual([201, 409])`, run-8). A 200 may be the point itself.
 */
const EXPECTS_BODY_STATUS =
  /\.to(?:Be|Equal|StrictEqual|Contain)\([^)]*\b(?:201|409|422)\b|HttpStatus\.(?:Created|Conflict|UnprocessableEntity)\b/;
/** A domain rule's id written as a string, e.g. 'BKG-INV-003'; a tag ('@BKG-INV-003') is not one. */
const RULE_ID_LITERAL = /(['"`])[A-Z]{2,5}-[A-Z]{2,6}-\d{3}\1/g;
/** The generated enum of the domain's rules: the one place their ids are written. */
const GENERATED_RULE_IDS = 'support/rule-id.ts';
/** What each QA folder may hold (QA-STRUCT-01). */
const FOLDER_FILES = {
  api: file => file.endsWith('.spec.ts'),
  e2e: file => /\.(spec|page)\.ts$/.test(file),
  sessions: file => file.endsWith('.setup.ts'),
  support: file => !file.endsWith('.spec.ts'),
};
/** A helper that asserts for the test (expectProblem, expectRuleViolation). */
const ASSERTING_HELPER = /\bexpect[A-Z]\w*\(/;
const EXPECT_CALL = /\bexpect(?:\.soft)?\(/g;

/** Whether every assertion of a test is about a status: the body is never looked at. */
function assertsStatusOnly(call) {
  if (ASSERTING_HELPER.test(call)) return false;
  const subjects = [...call.matchAll(EXPECT_CALL)].map(found => callText(call, found.index));
  return subjects.length > 0 && subjects.every(subject => /status\(\)/.test(subject));
}

export const CHECKS = {
  'QA-CQ-09': ctx =>
    unusedExports({
      // A file the Factory generates for every product (RuleId) waits for its users.
      checked: ts(ctx).filter(
        file =>
          !file.endsWith('.spec.ts') && !ctx.read(file).startsWith('// Generated by the Factory')
      ),
      users: ctx.files,
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeExportProblem(found, 'QA-CQ-09'),
    })),

  'QA-DATA-05': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        TIMERS_PROMISES,
        'a wait through timers/promises; wait for the condition with expect.poll or toPass (QA-DATA-05)'
      )
    ),

  'QA-DATA-06': ctx =>
    specs(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        EMAIL_LITERAL,
        'an e-mail address written as a literal; generate one per test (generateEmail) (QA-DATA-06)'
      ),
      ...lineMatches(
        ctx,
        f,
        MODULE_LEVEL_DATA,
        'test data built when the module loads is shared by every test; build it inside the test or a fixture (QA-DATA-06)'
      ),
    ]),

  'QA-DATA-07': ctx => {
    const support = ctx.files.filter(f => f.startsWith('support/'));
    if (support.some(f => CLEANUP_CALL.test(ctx.read(f)))) return [];
    return support.flatMap(f =>
      lineMatches(
        ctx,
        f,
        CREATES_TEST_DATA,
        'test data is created but nothing in support/ deletes it: register what a helper makes in the cleanup fixture, whose teardown calls test/cleanup (QA-DATA-07)'
      )
    );
  },

  'QA-API-04': ctx =>
    specs(ctx)
      .filter(f => f.startsWith('api/'))
      .flatMap(f =>
        testCalls(ctx, f)
          .filter(call => EXPECTS_BODY_STATUS.test(call.call) && assertsStatusOnly(call.call))
          .map(call => ({
            file: f,
            line: call.line,
            message: `"${call.title}" asserts the status alone; assert the part of the body the AC is about too — the problem's rule or field (readProblem), the data that comes back (response.json()) (QA-API-04)`,
          }))
      ),

  'QA-CQ-10': ctx =>
    findCopies({
      sources: ts(ctx).map(file => ({ file, kind: SourceKind.Script })),
      read: ctx.read,
      thresholds: QA_COPY_THRESHOLDS,
    }).map(found => ({
      file: found.file,
      line: found.lines.from,
      message: describeCopy(found, { rule: 'QA-CQ-10', home: QA_SHARED_HOME }),
    })),

  'QA-CQ-13': ctx => {
    const helpers = listHelperRequests(ctx);
    return specs(ctx).flatMap(file => {
      const text = ctx.read(file);
      return [...text.matchAll(REQUEST_CALL)]
        .map(call => ({ call, helper: helpers.get(normalizeRequest(call[1], call[3])) }))
        .filter(({ helper }) => helper)
        .map(({ call, helper }) => ({
          file,
          line: lineOf(text, call.index),
          message: `${normalizeRequest(call[1], call[3])} is written out here, and ${helper.name} (${helper.file}) already makes this request: call the helper (QA-CQ-13, the checked part of QA-CQ-03)`,
        }));
    });
  },

  'QA-CQ-14': ctx =>
    [...listTopLevelDefinitions(ctx)].flatMap(([name, places]) =>
      places
        .filter(place => !place.exported && !PLAYWRIGHT_EXPORTS.includes(name))
        .map(place => ({ place, others: places.filter(other => other.file !== place.file) }))
        .filter(({ others }) => others.length > 0)
        .map(({ place, others }) => ({
          file: place.file,
          line: place.line,
          message: `${name} is also defined in ${others.map(other => `${other.file}:${other.line}`).join(', ')}: define it once in support/ and import it, or give it a name of its own if it means something else (QA-CQ-14, the checked part of QA-CQ-03)`,
        }))
    ),

  'QA-CQ-12': ctx =>
    ts(ctx)
      .filter(file => file !== GENERATED_RULE_IDS)
      .flatMap(file => {
        const text = ctx.read(file);
        return [...text.matchAll(RULE_ID_LITERAL)].map(match => ({
          file,
          line: lineOf(text, match.index),
          message: `${match[0]}: name the rule through the generated RuleId (support/rule-id.ts) (QA-CQ-12)`,
        }));
      }),

  'QA-CQ-11': ctx =>
    findRepeatedDefinitions({
      checked: ts(ctx),
      read: ctx.read,
      ignoredNames: PLAYWRIGHT_EXPORTS,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeRepeat(found, { rule: 'QA-CQ-11', home: QA_SHARED_HOME }),
    })),

  'QA-CQ-08': ctx =>
    ts(ctx).flatMap(file => {
      const text = ctx.read(file);
      return publicState(text).map(found => ({
        file,
        line: text.slice(0, found.index).split('\n').length,
        message: `${found.name} is ${found.kind === 'signal' ? 'a writable signal anyone may set' : 'a public field anyone may change'}; make it private or protected and readonly, or expose \`.asReadonly()\` or a computed (QA-CQ-08)`,
      }));
    }),

  'QA-CQ-06': ctx =>
    ts(ctx).flatMap(file => {
      const text = ctx.read(file);
      return nounNamedFunctions(text).map(found => ({
        file,
        line: lineOf(text, found.index),
        message: `function "${found.name}" does not start with a verb; name what it does (buildStay, signIn, readApiUrl) (QA-CQ-06)`,
      }));
    }),

  'QA-CQ-02': ctx =>
    ts(ctx).flatMap(f => {
      const text = ctx.read(f);
      const lineAt = index => text.slice(0, index).split('\n').length;
      return [
        ...identifierSets(text).map(found => ({
          file: f,
          line: lineAt(found.index),
          message: `${found.name} is a closed set of identifiers written as an object \`as const\`; make it a string enum (QA-CQ-02)`,
        })),
        ...literalUnions(text).map(found => ({
          file: f,
          line: lineAt(found.index),
          message: `${found.name} is a closed set of identifiers written as a union; make it a string enum and use its members (QA-CQ-02)`,
        })),
      ];
    }),

  'QA-STRUCT-01': ctx =>
    ctx.files
      .filter(f => /^(api|e2e|sessions|support)\//.test(f))
      .filter(f => !FOLDER_FILES[f.slice(0, f.indexOf('/'))](f))
      .map(f => ({
        file: f,
        line: 1,
        message:
          'api/ holds *.spec.ts, e2e/ *.spec.ts and *.page.ts, sessions/ *.setup.ts, support/ helpers only',
      })),

  'QA-STRUCT-02': ctx =>
    specs(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /\b(test|describe)\.(describe\.)?only\(/,
        'focused test (.only) hides the rest of the suite'
      ),
      // A skipped test verifies nothing (QA-CQ-04): a known defect keeps failing, a later AC is deferred.
      ...lineMatches(
        ctx,
        f,
        /\btest\.(describe\.)?(skip|fixme)\(/,
        'skipped test verifies nothing: keep it failing and report the defect, or report the AC as deferred'
      ),
    ]),

  'QA-STRUCT-04': ctx => {
    const root = ctx.projectRoot;
    const nameOf = file => toPosix(relative(root, file));
    const graph = buildImportGraph({
      files: ctx.files.filter(file => /\.m?ts$/.test(file)).map(file => join(root, file)),
      read: file => ctx.read(nameOf(file)),
      resolveModule: createModuleResolver({ aliases: readProjectAliases(root) }),
    });
    return findImportCycles(graph).map(cycle => ({
      file: nameOf(cycle[0].file),
      line: cycle[0].entry.line,
      message: `import cycle: ${describeCycle(cycle, nameOf)}; move what they share into a support file both import`,
    }));
  },

  'QA-BOX-01': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bfrom\s+['"][^'"]*(backend\/|frontend\/|\/src\/)/,
        'imports product code; test through the API or the UI'
      )
    ),

  'QA-BOX-02': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bfrom\s+['"](pg|postgres|kysely|knex|@prisma\/client|typeorm)['"]/,
        'direct database access; use the API'
      )
    ),

  'QA-BOX-03': ctx =>
    ts(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /['"`]https?:\/\//,
        'hard-coded URL; use API_URL / BASE_URL through baseURL'
      ),
      ...lineMatches(
        ctx,
        f,
        /\w*(password|secret)\w*\s*[:=]\s*['"`][^'"`]+['"`]/i,
        'hard-coded secret; generate it for a user the test registers'
      ),
    ]),

  'QA-TRACE-01': ctx =>
    specs(ctx).flatMap(f =>
      testCalls(ctx, f)
        .filter(t => !TASK_AC_TS.test(t.title))
        .map(t => ({
          file: f,
          line: t.line,
          message: `"${t.title}": title must start with task and AC, e.g. 'B-02 AC-2: …'`,
        }))
    ),

  'QA-DATA-01': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        // test.setTimeout() sets a test's time limit (a race test's 30 s, qa-test-design); not a wait.
        /\bwaitForTimeout\(|(?<!\btest\.)\bsetTimeout\(/,
        'fixed wait; wait for an observable condition'
      )
    ),

  'QA-DATA-04': ctx =>
    ctx.files
      .filter(f => f.startsWith('e2e/'))
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          CLOCK_MOVE,
          'a browser test moves the product clock; only API tests may (two QA agents share one product): take dates from the data the test creates'
        )
      ),

  'QA-DATA-03': ctx =>
    ts(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /['"`]\d{4}-\d{2}-\d{2}/,
        'literal date; compute it with support/dates.ts'
      ),
      ...(f === 'support/dates.ts'
        ? []
        : lineMatches(
            ctx,
            f,
            /\bnew Date\(|\bDate\.now\(/,
            'wall-clock date outside support/dates.ts'
          )),
    ]),

  'QA-UI-01': ctx =>
    ctx.files
      .filter(f => f.startsWith('e2e/'))
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\blocator\(\s*['"`](\.|#|\/\/|xpath=|css=|\[)|nth-child|\bpage\.\$\$?\(/,
          'CSS/XPath selector; locate by role, label or text'
        )
      ),

  'QA-UI-02': ctx =>
    ctx.files
      .filter(f => f.startsWith('e2e/'))
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bexpect\(\s*await\b/,
          'one-shot assertion; use a web-first expect(locator)'
        )
      ),

  'QA-API-01': ctx =>
    apiSpecs(ctx).flatMap(f =>
      testCalls(ctx, f)
        .filter(t => !/\.status\(\)|toBeOK\(/.test(t.call))
        .map(t => ({ file: f, line: t.line, message: `"${t.title}" asserts no response status` }))
    ),
};

/** Runs every check (or `only`) and returns findings sorted by file and line. */
export function runChecks({ projectRoot, only }) {
  const root = resolve(projectRoot);
  const files = walk(root).map(f => toPosix(relative(root, f)));
  const cache = new Map();
  const ctx = {
    projectRoot: root,
    files,
    read: f => {
      if (!cache.has(f)) cache.set(f, readFileSync(join(root, f), 'utf8'));
      return cache.get(f);
    },
  };
  const ids = only ?? Object.keys(CHECKS);
  return ids
    .flatMap(rule => CHECKS[rule](ctx).map(finding => ({ rule, ...finding })))
    .sort(
      (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule)
    );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { values } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string', default: process.cwd() },
      json: { type: 'boolean', default: false },
      helpers: { type: 'boolean', default: false },
      only: { type: 'string', default: '' },
    },
  });
  if (values.helpers) {
    process.stdout.write(`${listHelpers(resolve(values.project), values.only)}\n`);
    process.exit(0);
  }
  const findings = runChecks({ projectRoot: values.project });
  if (values.json) process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`);
  else {
    for (const f of findings)
      process.stdout.write(`${f.rule}  ${f.file}:${f.line}  ${f.message}\n`);
    process.stdout.write(`\n${Object.keys(CHECKS).length} checks, ${findings.length} finding(s)\n`);
  }
  process.exit(findings.length ? 1 : 0);
}
