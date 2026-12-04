#!/usr/bin/env node
// Deterministic convention checks of the `fastapi-postgres` stack: the **auto**
// rules of ../conventions/ that ruff, mypy and the quality gates do not cover
// (see enforcement.json). Text-based on purpose: fast, dependency-free (no
// Python needed), explainable. Paths in findings are relative to the backend root.
//
// Usage: node run.mjs [appDir=app] [--project <backend root, default cwd>] [--json]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SKIP_DIRS = new Set([
  '.venv',
  'venv',
  '__pycache__',
  'node_modules',
  '.git',
  'coverage',
  '.mypy_cache',
  '.ruff_cache',
  '.pytest_cache',
  'htmlcov',
]);
const FEATURE_FILES = new Set([
  '__init__.py',
  'router.py',
  'schemas.py',
  'service.py',
  'repository.py',
  'models.py',
  'errors.py',
]);

const toPosix = p => p.split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.py')) out.push(full);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const codeLines = text =>
  text
    .split('\n')
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => !/^\s*#/.test(l));

/** Every match of `re` (global) in the file, as findings. */
const matches = (ctx, file, re, message) =>
  [...ctx.read(file).matchAll(re)].map(m => ({
    file,
    line: lineOf(ctx.read(file), m.index),
    message: typeof message === 'function' ? message(m) : message,
  }));

/** Matches on non-comment lines only. */
const lineMatches = (ctx, file, re, message) =>
  codeLines(ctx.read(file))
    .filter(({ l }) => re.test(l))
    .map(({ l, n }) => ({
      file,
      line: n,
      message: typeof message === 'function' ? message(l) : message,
    }));

/** Absolute module names imported by a file, with their line (relative imports resolved). */
function imports(ctx, file) {
  const pkg = file.replace(/\.py$/, '').split('/').slice(0, -1); // app/features/x/router.py → [app, features, x]
  const out = [];
  const resolveRel = (dots, rest) => {
    const base = pkg.slice(0, pkg.length - (dots.length - 1));
    return [...base, ...(rest ? rest.split('.') : [])].join('.');
  };
  for (const { l, n } of codeLines(ctx.read(file))) {
    let m = /^\s*from\s+(\.+)([\w.]*)\s+import\s+(.+)$/.exec(l);
    if (m) {
      const module = resolveRel(m[1], m[2]);
      out.push({
        module,
        names: m[3]
          .replace(/[()]/g, '')
          .split(',')
          .map(s => s.trim().split(/\s+as\s+/)[0])
          .filter(Boolean),
        line: n,
      });
      continue;
    }
    m = /^\s*from\s+([\w.]+)\s+import\s+(.+)$/.exec(l);
    if (m) {
      out.push({
        module: m[1],
        names: m[2]
          .replace(/[()]/g, '')
          .split(',')
          .map(s => s.trim().split(/\s+as\s+/)[0])
          .filter(Boolean),
        line: n,
      });
      continue;
    }
    m = /^\s*import\s+([\w.]+)/.exec(l);
    if (m) out.push({ module: m[1], names: [], line: n });
  }
  return out;
}

/** Modules a statement really reaches: `from app.features.x import service` reaches app.features.x.service. */
const targets = imp => [imp.module, ...imp.names.map(n => `${imp.module}.${n}`)];

const featureOf = file => /^app\/features\/([^/]+)\//.exec(file)?.[1] ?? null;
const inApp = ctx => ctx.files.filter(f => f.startsWith(`${ctx.appDir}/`));
const named = (ctx, base) => inApp(ctx).filter(f => f.endsWith(`/${base}`));

/** Lines of the indented block that follows line index `i` (0-based) in `lines`. */
function blockAfter(lines, i) {
  const indent = lines[i].length - lines[i].trimStart().length;
  const body = [];
  for (let j = i + 1; j < lines.length; j++) {
    const line = lines[j];
    if (line.trim() === '' || /^\s*#/.test(line)) continue;
    if (line.length - line.trimStart().length <= indent) break;
    body.push(line.trim());
  }
  return body;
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

export const CHECKS = {
  'BE-STRUCT-01': ctx =>
    inApp(ctx)
      .filter(f => /^app\/features\/[^/]+\//.test(f))
      .filter(f => f.split('/').length > 4 || !FEATURE_FILES.has(f.split('/')[3]))
      .map(f => ({
        file: f,
        line: 1,
        message: `unexpected module in a feature package; allowed: ${[...FEATURE_FILES].join(', ')}`,
      })),

  'BE-STRUCT-02': ctx =>
    inApp(ctx)
      .filter(f => f.startsWith('app/core/'))
      .flatMap(f =>
        imports(ctx, f)
          .filter(i => i.module.startsWith('app.features'))
          .map(i => ({ file: f, line: i.line, message: `core imports ${i.module}` }))
      ),

  'BE-STRUCT-03': ctx =>
    inApp(ctx)
      .filter(featureOf)
      .flatMap(f =>
        imports(ctx, f).flatMap(i => {
          const own = featureOf(f);
          const reached = targets(i)
            .map(t => /^app\.features\.(\w+)\.(\w+)/.exec(t))
            .filter(
              m => m && m[1] !== own && m[2] !== 'service' && FEATURE_FILES.has(`${m[2]}.py`)
            );
          return reached.length
            ? [
                {
                  file: f,
                  line: i.line,
                  message: `uses ${reached[0][0]}; go through app.features.${reached[0][1]}.service`,
                },
              ]
            : [];
        })
      ),

  'BE-API-01': ctx =>
    named(ctx, 'router.py').flatMap(f =>
      imports(ctx, f)
        .filter(
          i =>
            i.module === 'sqlalchemy' ||
            i.module.startsWith('sqlalchemy.') ||
            targets(i).some(t => /\.repository$/.test(t))
        )
        .map(i => ({
          file: f,
          line: i.line,
          message: `router imports ${i.module}${i.names.length ? ` (${i.names.join(', ')})` : ''}; call the service`,
        }))
    ),

  'BE-API-02': ctx =>
    named(ctx, 'router.py').flatMap(f => {
      const text = ctx.read(f);
      return [...text.matchAll(/@\w+\.(get|post|put|patch|delete)\(/g)].flatMap(m => {
        const call = callText(text, m.index);
        const empty = /status_code\s*=\s*(204|status\.HTTP_204_NO_CONTENT)/.test(call);
        const problems = [];
        if (!/response_model\s*=/.test(call) && !empty)
          problems.push('declare response_model= (or status_code=204)');
        if (m[1] === 'post' && !/status_code\s*=/.test(call))
          problems.push('declare status_code= for POST (201 on create)');
        return problems.map(p => ({ file: f, line: lineOf(text, m.index), message: p }));
      });
    }),

  'BE-API-03': ctx =>
    named(ctx, 'router.py').flatMap(f => [
      ...imports(ctx, f)
        .filter(i => targets(i).some(t => /\.models$/.test(t)))
        .map(i => ({
          file: f,
          line: i.line,
          message: 'router imports ORM models; return schemas',
        })),
      ...lineMatches(
        ctx,
        f,
        /\)\s*->\s*(dict|list\[dict|Dict)\b/,
        'route returns a bare dict; return a schema'
      ),
    ]),

  'BE-DATA-01': ctx =>
    named(ctx, 'models.py').flatMap(f =>
      matches(ctx, f, /\bColumn\(/g, 'legacy Column(); use Mapped[...] = mapped_column(...)')
    ),

  'BE-DATA-02': ctx =>
    inApp(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\b(text|execute|exec_driver_sql)\(\s*(f["']|["'][^"']*["']\s*(%|\.format\())/,
        'SQL built by string formatting; use bound parameters'
      )
    ),

  'BE-DATA-03': ctx =>
    named(ctx, 'repository.py').flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\.(commit|rollback)\(/,
        'repository ends a transaction; the service owns it'
      )
    ),

  'BE-DATA-05': ctx =>
    inApp(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /\bdatetime\.now\(\s*\)/,
        'naive datetime.now(); pass a zone or use the Clock'
      ),
      ...lineMatches(
        ctx,
        f,
        /\b(datetime\.utcnow|date\.today)\(/,
        l =>
          `${/utcnow/.test(l) ? 'datetime.utcnow()' : 'date.today()'} ignores the location zone; use the Clock`
      ),
      ...matches(
        ctx,
        f,
        /\bDateTime\((?![^)]*timezone\s*=\s*True)[^)]*\)/g,
        'DateTime column without timezone=True'
      ),
    ]),

  'BE-DATA-07': ctx =>
    inApp(ctx).flatMap(f => [
      ...lineMatches(ctx, f, /\bcreate_engine\(/, 'synchronous engine; use create_async_engine'),
      ...imports(ctx, f)
        .filter(
          i =>
            i.module.startsWith('sqlalchemy') &&
            i.names.some(n => n === 'Session' || n === 'sessionmaker')
        )
        .map(i => ({
          file: f,
          line: i.line,
          message: 'synchronous Session; use AsyncSession / async_sessionmaker',
        })),
    ]),

  'BE-MIG-02': ctx =>
    ctx.files
      .filter(f => /^migrations\/versions\/[^/]+\.py$/.test(f))
      .flatMap(f => {
        const lines = ctx.read(f).split('\n');
        const i = lines.findIndex(l => /^def downgrade\(/.test(l));
        if (i < 0) return [{ file: f, line: 1, message: 'revision has no downgrade()' }];
        const body = blockAfter(lines, i).filter(l => !/^("""|''')/.test(l) && !/^#/.test(l));
        return body.length === 0 || body.every(l => l === 'pass' || l === '...')
          ? [
              {
                file: f,
                line: i + 1,
                message:
                  'empty downgrade(); implement it or raise NotImplementedError with the reason',
              },
            ]
          : [];
      }),

  'BE-ERR-01': ctx =>
    [...named(ctx, 'service.py'), ...named(ctx, 'repository.py')].flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bHTTPException\b/,
        'HTTPException outside the HTTP layer; raise a domain error from app.core.errors'
      )
    ),

  'BE-ERR-03': ctx =>
    [...inApp(ctx)].flatMap(f => {
      const lines = ctx.read(f).split('\n');
      return lines.flatMap((l, i) => {
        if (/^\s*#/.test(l)) return [];
        if (/^\s*except\s*:/.test(l)) return [{ file: f, line: i + 1, message: 'bare except:' }];
        if (!/^\s*except\s+(Exception|BaseException)\b[^:]*:\s*(#.*)?$/.test(l)) return [];
        const body = blockAfter(lines, i);
        const swallowing =
          body.length > 0 &&
          body.every(b => /^(pass|\.\.\.|continue|(log|logger|logging)\.\w+\(.*\))$/.test(b));
        return swallowing
          ? [{ file: f, line: i + 1, message: 'broad except that swallows the error' }]
          : [];
      });
    }),

  'BE-SEC-01': ctx =>
    inApp(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /postgres(ql)?(\+\w+)?:\/\/[^:\s"'/@]+:[^@\s"']+@/,
        'connection string with a password in code'
      ),
      ...lineMatches(
        ctx,
        f,
        /\b\w*(SECRET|PASSWORD|API_KEY|TOKEN)\w*\s*(:\s*\w+\s*)?=\s*["'][^"']{6,}["']/i,
        'literal secret in code; read it from Settings'
      ),
    ]),

  'BE-SEC-03': ctx =>
    inApp(ctx)
      .filter(f => f !== 'app/core/config.py')
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\bos\.(environ|getenv)\b/,
          'environment read outside app/core/config.py; inject Settings'
        )
      ),

  'BE-TEST-01': ctx =>
    named(ctx, 'service.py')
      .filter(featureOf)
      .filter(f => {
        const dir = join(ctx.projectRoot, 'tests', 'features', featureOf(f));
        return !existsSync(dir) || !readdirSync(dir).some(n => /^test_.+\.py$/.test(n));
      })
      .map(f => ({ file: f, line: 1, message: `no tests/features/${featureOf(f)}/test_*.py` })),

  'BE-TEST-06': ctx =>
    ctx.files
      .filter(f => f.startsWith('tests/'))
      .flatMap(f =>
        lineMatches(
          ctx,
          f,
          /\b(time\.sleep|asyncio\.sleep)\(\s*(?!0\s*\))[^)]/,
          'test waits on the wall clock; fix time through the Clock'
        )
      ),

  'BE-CODE-04': ctx =>
    inApp(ctx).flatMap(f =>
      lineMatches(ctx, f, /(^|[^\w.])print\(/, 'print() in app code; use logging')
    ),

  'BE-CODE-05': ctx =>
    ctx.files.flatMap(f =>
      matches(
        ctx,
        f,
        /#\s*(noqa(?!:)|type:\s*ignore(?!\[))/g,
        m => `bare "${m[1].trim()}"; name the code it suppresses`
      )
    ),
};

/** Runs every check (or `only`) and returns findings sorted by file and line. */
export function runChecks({ appDir = 'app', projectRoot, only }) {
  const root = resolve(projectRoot);
  const files = walk(root).map(f => toPosix(relative(root, f)));
  const cache = new Map();
  const ctx = {
    projectRoot: root,
    appDir: toPosix(appDir).replace(/\/$/, ''),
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
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string', default: process.cwd() },
      json: { type: 'boolean', default: false },
    },
  });
  const findings = runChecks({ appDir: positionals[0] ?? 'app', projectRoot: values.project });
  if (values.json) process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`);
  else {
    for (const f of findings)
      process.stdout.write(`${f.rule}  ${f.file}:${f.line}  ${f.message}\n`);
    process.stdout.write(`\n${Object.keys(CHECKS).length} checks, ${findings.length} finding(s)\n`);
  }
  process.exit(findings.length ? 1 : 0);
}
