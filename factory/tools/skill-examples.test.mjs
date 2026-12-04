// Examples follow their rules (owner, 24.11): an agent copies the example of a skill, so an
// example that breaks a convention teaches the defect (run-8: requireRole('RECEPTIONIST'),
// reply.code(201), 'BKG-INV-001' in a test, /test-support/, `| currency`, three test-title
// formats). Each pattern below is a rule the stack checks enforce in product code; the test
// reads every fenced code block of every skill and template and fails on the pattern there too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FACTORY = join(ROOT, 'factory');
/** Stacks whose examples are TypeScript; the Python stacks have their own forms. */
const PYTHON_STACK = /\/(fastapi-postgres|qa-pytest-playwright)\//;
const SKIPPED_DIR = /(^|\/)(node_modules|fixtures|dist|coverage)$/;

/** Every SKILL.md and template file of the TypeScript stacks, core and the domains. */
function listSkillFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIPPED_DIR.test(path) ? [] : listSkillFiles(path);
    const wanted = name === 'SKILL.md' || name.endsWith('.tpl');
    return wanted && !PYTHON_STACK.test(path)
      ? [{ path: relative(ROOT, path), text: readFileSync(path, 'utf8') }]
      : [];
  });
}

/** The code of a file: its fenced blocks for a skill, the whole file for a template. */
function readCode(file) {
  if (file.path.endsWith('.tpl')) return [file.text];
  return [...file.text.matchAll(/```(?:ts|typescript|html|js)\n([\s\S]*?)```/g)].map(m => m[1]);
}

/** A rule the examples must keep, as the pattern of its violation. */
const RULES = [
  {
    rule: 'BE-CQ-01, BE-SEC-04: a role is a member of the Role enum',
    pattern: /requireRole\(\s*['"]/,
  },
  { rule: 'BE-CQ-11: a status code by name (HttpStatus)', pattern: /reply\.code\(\s*\d{3}\s*\)/ },
  {
    rule: 'BE-CQ-18, FE-CQ-20, QA-CQ-12: a rule id through the generated RuleId',
    pattern: /(['"`])[A-Z]{2,5}-[A-Z]{2,6}-\d{3}\1/,
  },
  { rule: 'one prefix for test support: /test/', pattern: /test-support\/(?=[a-z])/ },
  { rule: 'FE-TEXT-06: one price formatter, never the currency pipe', pattern: /\|\s*currency\b/ },
  {
    rule: 'ac-traceability: a domain rule is a tag at the end of the title (@BKG-…)',
    pattern: /\b(?:it|test|describe)\(\s*(['"`])[^'"`\n]*\[[A-Z]{2,5}-[A-Z]{2,6}-\d{3}\]/,
  },
  {
    rule: 'ac-traceability: a test title starts with the task id before the AC',
    pattern: /\b(?:it|test)\(\s*(['"`])AC-\d+:/,
  },
  {
    rule: "QA-API-04 / Playwright: a tag in the title, not { tag: '@…' }",
    pattern: /\{\s*tag:\s*'@/,
  },
];

const FILES = listSkillFiles(FACTORY);

for (const { rule, pattern } of RULES)
  test(`skill examples keep ${rule}`, () => {
    const offenders = FILES.flatMap(file =>
      readCode(file).flatMap(code =>
        code
          .split('\n')
          .filter(line => pattern.test(line))
          .map(line => `${file.path}: ${line.trim()}`)
      )
    );
    assert.deepEqual(offenders, []);
  });

test('the examples are read at all (the test sees skills and templates)', () => {
  assert.ok(FILES.length > 100, `${FILES.length} files`);
  assert.ok(FILES.some(file => readCode(file).length > 0));
});
