#!/usr/bin/env node
// Deterministic convention checks of the `qa-pytest-playwright` stack: the
// **auto** rules of ../conventions/ that the quality gates do not cover (see
// enforcement.json). Text-based on purpose: fast, dependency-free, explainable.
// Paths in findings are relative to the QA root.
//
// Usage: node run.mjs [--project <QA root, default cwd>] [--json]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SKIP_DIRS = new Set([
  'node_modules',
  '.venv',
  'venv',
  '__pycache__',
  '.git',
  'reports',
  'test-results',
  'playwright-report',
  '.pytest_cache',
  '.ruff_cache',
]);

const toPosix = p => p.split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(py|ts)$/.test(name)) out.push(full);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const isComment = line => /^\s*(#|\/\/|\*)/.test(line);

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

const py = ctx => ctx.files.filter(f => f.startsWith('api/') && f.endsWith('.py'));
const ts = ctx => ctx.files.filter(f => f.startsWith('e2e/') && f.endsWith('.ts'));
const tests = ctx => ctx.files.filter(f => /(^|\/)test_[^/]+\.py$|\.spec\.ts$/.test(f));

/** Body lines of the indented block that follows line index `i`. */
function blockAfter(lines, i) {
  const indent = lines[i].length - lines[i].trimStart().length;
  const body = [];
  for (let j = i + 1; j < lines.length; j++) {
    const line = lines[j];
    if (line.trim() === '') continue;
    if (line.length - line.trimStart().length <= indent) break;
    body.push(line);
  }
  return body;
}

const TASK_AC_PY = /^test_[a-z]\d{2}_ac\d+_\w+$/;
const TASK_AC_TS = /^[A-Z]-\d{2} AC-\d+: \S/;
const TRACE_ID = /\b([A-Z]-\d{2}|D-\d+)\b/;

export const CHECKS = {
  'QA-STRUCT-01': ctx => [
    ...py(ctx)
      .filter(f => !/^(conftest\.py|__init__\.py|_.+\.py|test_.+\.py)$/.test(basename(f)))
      .map(f => ({
        file: f,
        line: 1,
        message: 'api/ holds conftest.py, _helpers.py and test_*.py only',
      })),
    ...ts(ctx)
      .filter(f => !/\.(spec|fixtures|page)\.ts$/.test(f))
      .map(f => ({
        file: f,
        line: 1,
        message: 'e2e/ holds *.spec.ts, *.fixtures.ts and *.page.ts only',
      })),
  ],

  'QA-STRUCT-02': ctx =>
    tests(ctx).flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /\b(test|describe|it)\.(describe\.)?only\(/,
        'focused test (.only) hides the rest of the suite'
      ),
      ...lineMatches(
        ctx,
        f,
        /@pytest\.mark\.(skip|xfail)\b|\btest\.(skip|fixme)\(/,
        'skip without a defect or task id in its reason'
      ).filter(finding => !TRACE_ID.test(ctx.read(f).split('\n')[finding.line - 1])),
    ]),

  'QA-BOX-01': ctx => [
    ...py(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /^\s*(from|import)\s+(app|backend)(\.|\s|$)/,
        'imports product code; test through the API'
      )
    ),
    ...ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bfrom\s+['"][^'"]*(frontend\/|src\/app)/,
        'imports product code; test through the UI'
      )
    ),
  ],

  'QA-BOX-02': ctx => [
    ...py(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /^\s*(from|import)\s+(sqlalchemy|psycopg2?|asyncpg)\b/,
        'direct database access; use the API'
      )
    ),
    ...ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bfrom\s+['"](pg|postgres|knex|@prisma\/client)['"]/,
        'direct database access; use the API'
      )
    ),
  ],

  'QA-BOX-03': ctx =>
    [...py(ctx), ...ts(ctx)].flatMap(f => [
      ...lineMatches(ctx, f, /['"`]https?:\/\//, 'hard-coded URL; use API_URL / baseURL'),
      ...lineMatches(
        ctx,
        f,
        /\w*password\w*\s*[:=]\s*['"`][^'"`]+['"`]/i,
        'hard-coded password; generate it for a user the test registers'
      ),
    ]),

  'QA-TRACE-01': ctx => [
    ...py(ctx).flatMap(f =>
      lineMatches(ctx, f, /^\s*(async\s+)?def\s+test_\w*\s*\(/, l => {
        const name = /def\s+(test_\w+)/.exec(l)[1];
        return `${name}: name must start with task and AC, e.g. test_b02_ac2_…`;
      }).filter(
        finding =>
          !TASK_AC_PY.test(/def\s+(test_\w+)/.exec(ctx.read(f).split('\n')[finding.line - 1])[1])
      )
    ),
    ...ts(ctx)
      .filter(f => f.endsWith('.spec.ts'))
      .flatMap(f =>
        [...ctx.read(f).matchAll(/(?<![.\w])test\(\s*(['"`])(.*?)\1/g)]
          .filter(m => !TASK_AC_TS.test(m[2]))
          .map(m => ({
            file: f,
            line: lineOf(ctx.read(f), m.index),
            message: `"${m[2]}": title must start with task and AC, e.g. 'B-02 AC-2: …'`,
          }))
      ),
  ],

  'QA-DATA-01': ctx =>
    [...py(ctx), ...ts(ctx)].flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\btime\.sleep\(|\basyncio\.sleep\(\s*(?!0\s*\))[^)]|\bwaitForTimeout\(/,
        'fixed wait; wait for an observable condition'
      )
    ),

  'QA-DATA-03': ctx =>
    [...py(ctx), ...ts(ctx)].flatMap(f => [
      ...lineMatches(
        ctx,
        f,
        /['"`]\d{4}-\d{2}-\d{2}/,
        'literal date; compute it from today in the location zone'
      ),
      ...lineMatches(
        ctx,
        f,
        /\bdatetime\.(now\(\s*\)|utcnow\()|\bdate\.today\(/,
        'naive "now"; use the date helper in the location zone'
      ),
    ]),

  'QA-UI-01': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\blocator\(\s*['"`](\.|#|\/\/|xpath=|css=|\[)|nth-child|\bpage\.\$\$?\(/,
        'CSS/XPath selector; locate by role, label or text'
      )
    ),

  'QA-UI-02': ctx =>
    ts(ctx).flatMap(f =>
      lineMatches(
        ctx,
        f,
        /\bexpect\(\s*await\b/,
        'one-shot assertion; use a web-first expect(locator)'
      )
    ),

  'QA-API-01': ctx =>
    py(ctx)
      .filter(f => /(^|\/)test_[^/]+\.py$/.test(f))
      .flatMap(f => {
        const lines = ctx.read(f).split('\n');
        return lines.flatMap((l, i) => {
          const m = /^\s*(async\s+)?def\s+(test_\w+)/.exec(l);
          if (!m) return [];
          return blockAfter(lines, i).some(b => /status_code/.test(b))
            ? []
            : [{ file: f, line: i + 1, message: `${m[2]} asserts no status code` }];
        });
      }),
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
    },
  });
  const findings = runChecks({ projectRoot: values.project });
  if (values.json) process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`);
  else {
    for (const f of findings)
      process.stdout.write(`${f.rule}  ${f.file}:${f.line}  ${f.message}\n`);
    process.stdout.write(`\n${Object.keys(CHECKS).length} checks, ${findings.length} finding(s)\n`);
  }
  process.exit(findings.length ? 1 : 0);
}
