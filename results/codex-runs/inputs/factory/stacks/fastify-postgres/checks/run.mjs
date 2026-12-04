#!/usr/bin/env node
// Deterministic convention checks of the `fastify-postgres` stack: the **auto**
// rules of ../conventions/ that ESLint, Prettier, tsc and the quality gates do
// not cover (see enforcement.json). Text-based on purpose: fast, dependency-free,
// explainable. Paths in findings are relative to the backend root.
//
// Usage: node run.mjs [--project <backend root, default cwd>] [--json]
//        node run.mjs --helpers [--only <part of a path>]  (the index of src/core/ and test/support/)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  identifierSets,
  impurities,
  literalUnions,
  publicState,
  mappingSwitches,
  skippedTests,
  nounNamedFunctions,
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
  listReachedFiles,
  readProjectAliases,
} from '../../../core/checks/import-graph.mjs';
import { findRepeatedVariables } from '../../../core/checks/product-variables.mjs';
import { listHelpers } from './helpers.mjs';

const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'reports']);
const FEATURE_FILES = new Set([
  'routes.ts',
  'schemas.ts',
  'service.ts',
  'repository.ts',
  'errors.ts',
]);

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

/** Every match of `re` (global) in the file, as findings. */
const matches = (ctx, file, re, message) =>
  [...ctx.read(file).matchAll(re)].map(m => ({
    file,
    line: lineOf(ctx.read(file), m.index),
    message: typeof message === 'function' ? message(m) : message,
  }));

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

/**
 * Imports of a file: `target` is the backend-root-relative file it resolves to (relative or through
 * a tsconfig alias), or the specifier of a package; `reached` adds what its barrels re-export.
 */
function imports(ctx, file) {
  const graph = ctx.readGraph();
  return (graph.get(join(ctx.projectRoot, file)) ?? []).map(entry => ({
    spec: entry.spec,
    line: entry.line,
    target: entry.target ? ctx.toRootPath(entry.target) : entry.spec,
    reached: entry.target ? listReachedFiles(graph, entry.target).map(ctx.toRootPath) : [],
  }));
}

/** The import as written, and the file behind a barrel when that is where it leads. */
const describeImport = (entry, path) =>
  path === entry.target ? entry.spec : `${entry.spec} (re-exports ${path})`;

/** The first reached file that breaks a boundary, as a finding of the importing file. */
function findCrossing(file, entry, crosses, message) {
  const path = entry.reached.find(crosses);
  return path
    ? [{ file, line: entry.line, message: message(describeImport(entry, path), path) }]
    : [];
}

const src = ctx => ctx.files.filter(f => f.startsWith('src/'));
/** A column constraint Postgres names itself: `column.unique()`, `column.check(sql…)` (BE-MIG-04). */
const UNNAMED_COLUMN_CONSTRAINT = /\.(?:unique|check)\(/g;
/** A constraint written in SQL without `CONSTRAINT <name>` before it (BE-MIG-04). */
const UNNAMED_SQL_CONSTRAINT =
  /(?<!CONSTRAINT\s+\w+\s+)\b(?:UNIQUE|CHECK|EXCLUDE)\b(?=\s*(?:USING\b|\())/g;
/** A named constraint and its kind, in Kysely or in SQL (BE-MIG-04). */
const NAMED_CONSTRAINT =
  /\.add(Unique|Check|Exclusion)Constraint\(\s*['"`](\w+)|CONSTRAINT\s+(\w+)\s+(UNIQUE|CHECK|EXCLUDE)\b/g;
/** The prefix a constraint's name starts with, by its kind. */
const CONSTRAINT_PREFIX = { unique: 'uq_', check: 'ck_', exclusion: 'ex_', exclude: 'ex_' };

/** A domain rule's id written as a string, e.g. 'BKG-INV-003'. */
const RULE_ID_LITERAL = /(['"`])[A-Z]{2,5}-[A-Z]{2,6}-\d{3}\1/g;
/** The generated enum of the domain's rules: the one place their ids are written. */
const GENERATED_RULE_IDS = /(^|\/)rule-id\.ts$/;
/** `api.get('/hotels', …)` or `app.post("/x", …)`: a route whose path is a string. */
const ROUTE_PATH_LITERAL =
  /\b(?:api|app|fastify|instance)\.(?:get|post|put|patch|delete|head|options)\(\s*(['"`][^'"`]*['"`])/g;
const featureOf = file => /^src\/features\/([^/]+)\//.exec(file)?.[1] ?? null;
const named = (ctx, base) =>
  src(ctx).filter(f => f.startsWith('src/features/') && basename(f) === base);

/** Text of a call starting at `index` up to its matching closing parenthesis. */
function callText(text, index) {
  let depth = 0;
  for (let i = text.indexOf('(', index); i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(index, i + 1);
  }
  return text.slice(index);
}

/** Route registrations: app.get('/path', { schema … }, handler) and friends. */
function routes(ctx, file) {
  const text = ctx.read(file);
  return [...text.matchAll(/\b\w+\.(get|post|put|patch|delete)\(\s*(['"`])([^'"`]*)\2/g)].map(
    m => ({
      method: m[1],
      path: m[3],
      call: callText(text, m.index),
      line: lineOf(text, m.index),
    })
  );
}

/** Body of the `catch (…) { … }` block starting at `index`. */
function catchBody(text, index) {
  const open = text.indexOf('{', index);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

/** Where code shared by two features belongs (BE-CQ-15, BE-CQ-16). */
const BE_SHARED_HOME = 'one function in the feature, or in src/core/ when two features need it';
/** A feature folder: its route, service and repository may share a name (`listRooms`). */
const FEATURE_HOME = /^src\/features\/[^/]+\//;
/** Names a framework asks every file of a kind to export: a migration's `up` and `down`. */
const FRAMEWORK_EXPORTS = ['up', 'down'];
const readFeatureHome = file => FEATURE_HOME.exec(file)?.[0] ?? null;
const listSourceFiles = ctx => src(ctx).filter(file => !file.endsWith('.d.ts'));

/** A role compared inside a route file: the route declares preHandler: requireRole(…) instead (BE-SEC-05). */
const ROLE_COMPARISON = /\.role\s*[!=]==?|[!=]==?\s*Role\.[A-Z]\w*/;

export const CHECKS = {
  'BE-STRUCT-01': ctx =>
    src(ctx)
      .filter(f => f.startsWith('src/features/'))
      .filter(f => f.split('/').length !== 4 || !FEATURE_FILES.has(basename(f)))
      .map(f => ({
        file: f,
        line: 1,
        message: `unexpected file in a feature folder; allowed: ${[...FEATURE_FILES].join(', ')}`,
      })),

  'BE-STRUCT-02': ctx =>
    src(ctx)
      .filter(f => f.startsWith('src/core/'))
      .flatMap(f =>
        imports(ctx, f).flatMap(entry =>
          findCrossing(
            f,
            entry,
            path => path.startsWith('src/features/'),
            target => `core imports ${target}; core stays free of features`
          )
        )
      ),

  'BE-STRUCT-03': ctx =>
    src(ctx)
      .filter(featureOf)
      .flatMap(f =>
        imports(ctx, f).flatMap(entry =>
          findCrossing(
            f,
            entry,
            path =>
              featureOf(path) &&
              featureOf(path) !== featureOf(f) &&
              basename(path) !== 'service.ts',
            (target, path) =>
              `uses ${target}; go through src/features/${featureOf(path)}/service.ts`
          )
        )
      ),

  'BE-STRUCT-05': ctx =>
    findImportCycles(ctx.readGraph()).map(cycle => ({
      file: ctx.toRootPath(cycle[0].file),
      line: cycle[0].entry.line,
      message: `import cycle: ${describeCycle(cycle, ctx.toRootPath)}; move what they share into a file both import`,
    })),

  'BE-API-01': ctx =>
    named(ctx, 'routes.ts').flatMap(f =>
      imports(ctx, f)
        .filter(i => /^(kysely|pg)(\/|$)/.test(i.spec) || basename(i.target) === 'repository.ts')
        .map(i => ({ file: f, line: i.line, message: `routes import ${i.spec}; call the service` }))
    ),

  'BE-API-02': ctx =>
    named(ctx, 'routes.ts').flatMap(f =>
      routes(ctx, f).flatMap(r => {
        const problems = [];
        if (!/\bresponse\s*:/.test(r.call))
          problems.push(`${r.method.toUpperCase()} ${r.path}: declare schema.response`);
        // The contract decides the success code (run-4): 201 creates a resource, 200 or 204 do not.
        else if (r.method === 'post' && !/\b20[014]\s*:/.test(r.call))
          problems.push(
            `POST ${r.path}: declare its success response (201, 200 or 204, as the contract says)`
          );
        return problems.map(message => ({ file: f, line: r.line, message }));
      })
    ),

  'BE-API-03': ctx =>
    named(ctx, 'routes.ts').flatMap(f =>
      routes(ctx, f).flatMap(r => {
        const problems = [];
        // A POST without a request body in the contract (sign-out, a confirmation) declares none (run-4).
        const takesBody = ['put', 'patch'].includes(r.method) || /request\.body\b/.test(r.call);
        if (takesBody && !/\bbody\s*:/.test(r.call)) problems.push('declare schema.body');
        if (/:\w+/.test(r.path) && !/\bparams\s*:/.test(r.call))
          problems.push('declare schema.params');
        if (/request\.query\b/.test(r.call) && !/\bquerystring\s*:/.test(r.call))
          problems.push('declare schema.querystring');
        return problems.map(p => ({
          file: f,
          line: r.line,
          message: `${r.method.toUpperCase()} ${r.path}: ${p}`,
        }));
      })
    ),

  'BE-DATA-01': ctx =>
    named(ctx, 'repository.ts').flatMap(f =>
      lineMatches(
        ctx,
        f,
        /Kysely<any>|\bas any\b|:\s*any\b/,
        'untyped data access; use Kysely<Database> and the table types'
      )
    ),

  'BE-DATA-02': ctx =>
    src(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bsql\.raw\(|\.query\(\s*`[^`]*\$\{|\.query\(\s*['"][^'"]*['"]\s*\+/,
        'SQL built from strings; use the builder or bound values'
      )
    ),

  'BE-DATA-03': ctx =>
    named(ctx, 'repository.ts').flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\.transaction\(\)|['"`]\s*(BEGIN|COMMIT|ROLLBACK)\b/i,
        'repository controls a transaction; the service owns it'
      )
    ),

  'BE-DATA-05': ctx => [
    ...src(ctx)
      .filter(f => f !== 'src/core/clock.ts')
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bnew Date\(\s*\)|\bDate\.now\(\)/,
          'wall-clock time outside the Clock; inject it'
        )
      ),
    ...ctx.files
      .filter(f => f.startsWith('migrations/'))
      .flatMap(f =>
        lineMatches(ctx, f, /['"]timestamp['"]/, 'timestamp without time zone; use timestamptz')
      ),
  ],

  'BE-DATA-07': ctx =>
    src(ctx)
      .filter(f => f !== 'src/core/db.ts')
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bnew (Pool|Client|Kysely)\b/,
          'creates a pool or Kysely outside src/core/db.ts'
        )
      ),

  'BE-MIG-04': ctx =>
    ctx.files
      .filter(file => /^migrations\/[^/]+\.ts$/.test(file))
      .flatMap(file => {
        const text = ctx.read(file);
        const unnamed = [
          ...text.matchAll(UNNAMED_COLUMN_CONSTRAINT),
          ...text.matchAll(UNNAMED_SQL_CONSTRAINT),
        ].map(match => ({
          file,
          line: lineOf(text, match.index),
          message: `${match[0].trim()} without a name: Postgres makes one up that no error translation knows; name it ex_…, uq_… or ck_… (BE-MIG-04)`,
        }));
        const misnamed = [...text.matchAll(NAMED_CONSTRAINT)]
          .map(match => ({
            match,
            name: match[2] ?? match[3],
            kind: (match[1] ?? match[4]).toLowerCase(),
          }))
          .filter(({ name, kind }) => !name.startsWith(CONSTRAINT_PREFIX[kind]))
          .map(({ match, name, kind }) => ({
            file,
            line: lineOf(text, match.index),
            message: `constraint ${name}: a ${kind} constraint's name starts with ${CONSTRAINT_PREFIX[kind]} (BE-MIG-04)`,
          }));
        return [...unnamed, ...misnamed];
      }),

  'BE-MIG-02': ctx =>
    ctx.files
      .filter(f => /^migrations\/[^/]+\.ts$/.test(f))
      .flatMap(f => {
        const text = ctx.read(f);
        const m = /export\s+async\s+function\s+down\s*\([^)]*\)[^{]*\{/.exec(text);
        if (!m) return [{ file: f, line: 1, message: 'migration has no down()' }];
        const body = catchBody(text, m.index)
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !l.startsWith('//'));
        return body.length === 0
          ? [
              {
                file: f,
                line: lineOf(text, m.index),
                message: 'empty down(); revert the migration or throw with the reason',
              },
            ]
          : [];
      }),

  'BE-ERR-01': ctx =>
    [...named(ctx, 'service.ts'), ...named(ctx, 'repository.ts')].flatMap(f => [
      ...imports(ctx, f)
        .filter(i => /^fastify(\/|$)|^@fastify\//.test(i.spec))
        .map(i => ({
          file: f,
          line: i.line,
          message: 'HTTP framework outside the HTTP layer; throw a domain error',
        })),
      ...lineMatches(
        ctx,
        f,
        /\breply\.|\bstatusCode\b/,
        'HTTP status outside the HTTP layer; throw a domain error'
      ),
    ]),

  'BE-ERR-03': ctx =>
    src(ctx).flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/(?<!\.)\bcatch\s*(\([^)]*\))?\s*\{/g)].flatMap(m => {
        const body = catchBody(text, m.index)
          .split('\n')
          .map(l => l.trim())
          .filter(l => l && !l.startsWith('//'));
        const swallowing = body.every(l =>
          /^(\w+\.)*(log|logger|console)\.\w+\(.*\);?$|^(request|app)\.log\.\w+\(.*\);?$/.test(l)
        );
        return swallowing
          ? [
              {
                file: f,
                line: lineOf(text, m.index),
                message: body.length
                  ? 'catch only logs; translate a known error into a DomainError or rethrow it (BE-ERR-03)'
                  : 'empty catch hides the failure; translate a known error into a DomainError or rethrow it (BE-ERR-03)',
              },
            ]
          : [];
      });
    }),

  'BE-SEC-01': ctx =>
    src(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /postgres(ql)?:\/\/[^:\s"'`/@]+:[^@\s"'`]+@/,
        'connection string with a password in code'
      ),
      ...lineMatches(
        ctx,
        f,
        // A pattern of a field is a rule for the value, not a secret (run-12: PASSWORD_PATTERN).
        /\b(?!\w*(?:pattern|regexp?)\b)\w*(secret|password|apiKey|api_key|token)\w*\s*[:=]\s*['"`][^'"`]{6,}['"`]/i,
        'literal secret in code; read it from the config'
      ),
    ]),

  'BE-SEC-03': ctx =>
    src(ctx)
      .filter(f => f !== 'src/core/config.ts')
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bprocess\.env\b/,
          'environment read outside src/core/config.ts; inject the config'
        )
      ),

  'BE-TEST-01': ctx =>
    named(ctx, 'service.ts')
      .filter(f => {
        const dir = join(ctx.projectRoot, 'test', 'features', featureOf(f));
        return !existsSync(dir) || !readdirSync(dir).some(n => n.endsWith('.test.ts'));
      })
      .map(f => ({ file: f, line: 1, message: `no test/features/${featureOf(f)}/*.test.ts` })),

  'BE-TEST-06': ctx =>
    ctx.files
      .filter(f => f.startsWith('test/'))
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bsetTimeout\(|\bsleep\(/,
          'test waits on the wall clock; fix time through the Clock'
        )
      ),

  'BE-CODE-04': ctx =>
    src(ctx).flatMap(f =>
      lineMatches(ctx, f, /\bconsole\.\w+\(/, 'console in app code; use the Fastify logger')
    ),

  'BE-CQ-01': ctx =>
    ctx.files.flatMap(f => {
      const text = ctx.read(f);
      return [
        ...identifierSets(text).map(found => ({
          file: f,
          line: lineOf(text, found.index),
          message: `${found.name} is a closed set of identifiers written as an object \`as const\`; make it a string enum (BE-CQ-01)`,
        })),
        ...literalUnions(text).map(found => ({
          file: f,
          line: lineOf(text, found.index),
          message: `${found.name} is a closed set of identifiers written as a union; make it a string enum and use its members (BE-CQ-01)`,
        })),
      ];
    }),

  'BE-CQ-02': ctx =>
    src(ctx).flatMap(f => {
      const text = ctx.read(f);
      return mappingSwitches(text).map(o => ({
        file: f,
        line: lineOf(text, o.index),
        message:
          'a switch whose cases only return values is a mapping; use a constant Record<Enum, T> (BE-CQ-02)',
      }));
    }),

  'BE-CQ-09': ctx =>
    src(ctx).flatMap(file => {
      const text = ctx.read(file);
      return impurities(text, [
        'reads randomness (Math.random())',
        'keeps module state (module-level let)',
      ]).map(found => ({
        file,
        line: lineOf(text, found.index),
        message: `${found.what}; functions that compute are pure: pass it in, keep state in a repository (BE-CQ-09)`,
      }));
    }),

  'BE-CQ-14': ctx =>
    unusedExports({
      // A file the Factory generates for every product (PRODUCT_CONFIG, RuleId) waits for its users.
      checked: src(ctx).filter(
        file => !file.endsWith('.d.ts') && !ctx.read(file).startsWith('// Generated by the Factory')
      ),
      users: ctx.files,
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeExportProblem(found, 'BE-CQ-14'),
    })),

  'BE-SEC-05': ctx =>
    src(ctx)
      .filter(file => basename(file) === 'routes.ts')
      .flatMap(file =>
        lineMatches(
          ctx,
          file,
          ROLE_COMPARISON,
          'a role compared in a route; declare preHandler: requireRole(…) on the route (BE-SEC-05)'
        )
      ),

  'BE-CQ-15': ctx =>
    findCopies({
      sources: listSourceFiles(ctx).map(file => ({ file, kind: SourceKind.Script })),
      read: ctx.read,
    }).map(found => ({
      file: found.file,
      line: found.lines.from,
      message: describeCopy(found, { rule: 'BE-CQ-15', home: BE_SHARED_HOME }),
    })),

  'BE-CQ-17': ctx => findRepeatedVariables({ files: listSourceFiles(ctx), read: ctx.read }),

  'BE-CQ-18': ctx =>
    src(ctx)
      .filter(file => !GENERATED_RULE_IDS.test(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return [...text.matchAll(RULE_ID_LITERAL)].map(match => ({
          file,
          line: lineOf(text, match.index),
          message: `${match[0]}: name the rule through the generated RuleId (src/core/rule-id.ts) (BE-CQ-18)`,
        }));
      }),

  'BE-CQ-19': ctx =>
    src(ctx)
      .filter(file => /\/routes\.ts$/.test(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return [...text.matchAll(ROUTE_PATH_LITERAL)].map(match => ({
          file,
          line: lineOf(text, match.index),
          message: `${match[1]}: a route's path is a member of the feature's route enum (BE-CQ-19)`,
        }));
      }),

  'BE-CQ-16': ctx =>
    findRepeatedDefinitions({
      checked: listSourceFiles(ctx),
      read: ctx.read,
      ignoredNames: FRAMEWORK_EXPORTS,
      homeOf: readFeatureHome,
    }).map(found => ({
      file: found.file,
      line: found.line,
      message: describeRepeat(found, { rule: 'BE-CQ-16', home: BE_SHARED_HOME }),
    })),

  'BE-CQ-12': ctx =>
    src(ctx).flatMap(file => {
      const text = ctx.read(file);
      return publicState(text).map(found => ({
        file,
        line: lineOf(text, found.index),
        // The backend has no signals: a field anyone may change is the finding (run-8: the message spoke of signals).
        message: `${found.name} is a public field anyone may change; make it private and readonly, or expose a getter (BE-CQ-12)`,
      }));
    }),

  'BE-CQ-10': ctx =>
    ctx.files
      .filter(file => /\.ts$/.test(file) && !/\.d\.ts$/.test(file))
      .flatMap(file => {
        const text = ctx.read(file);
        return nounNamedFunctions(text).map(found => ({
          file,
          line: lineOf(text, found.index),
          message: `function "${found.name}" does not start with a verb; name what it does (findBooking, computeTotal, isFree) (BE-CQ-10)`,
        }));
      }),

  'BE-CQ-04': ctx =>
    ctx.files
      .filter(f => f.startsWith('test/'))
      .flatMap(f =>
        skippedTests(ctx.read(f)).map(m => ({
          file: f,
          line: m.line,
          message: `skipped or focused test (${m.call}); a skipped test verifies nothing (BE-CQ-04)`,
        }))
      ),

  'BE-CODE-05': ctx =>
    ctx.files.flatMap(f => [
      ...matches(ctx, f, /@ts-ignore\b/g, '@ts-ignore; use @ts-expect-error with a reason'),
      ...matches(ctx, f, /@ts-expect-error(?![ \t]+\S)/g, '@ts-expect-error without a reason'),
      ...matches(
        ctx,
        f,
        /eslint-disable(?:-next-line|-line)?(?![-\w])(?![ \t]+[\w@/-]+[ \t]+--[ \t]+\S)/g,
        'eslint-disable must name the rule and give a reason after --'
      ),
    ]),
};

/** Runs every check (or `only`) and returns findings sorted by file and line. */
export function runChecks({ projectRoot, only }) {
  const root = resolve(projectRoot);
  const files = walk(root).map(f => toPosix(relative(root, f)));
  const cache = new Map();
  const resolveModule = createModuleResolver({ aliases: readProjectAliases(root) });
  let graph = null;
  const ctx = {
    projectRoot: root,
    files,
    toRootPath: file => toPosix(relative(root, file)),
    readGraph: () => {
      graph ??= buildImportGraph({
        files: files.filter(file => file.startsWith('src/')).map(file => join(root, file)),
        read: file => ctx.read(ctx.toRootPath(file)),
        resolveModule,
      });
      return graph;
    },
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
