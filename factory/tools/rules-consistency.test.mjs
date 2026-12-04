// One meaning per rule along the chain analyst → architect → designer → backlog → executors →
// reviewers → QA (owner, 24.11): a rule an agent cites exists, a value a text names is the value
// the variables hold, and two texts never tell an agent two different things. Run-8 found dozens
// of such drifts (the report of the factory's weak spots); each test below pins one kind of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FACTORY = join(ROOT, 'factory');
const DEFAULTS = readFileSync(join(FACTORY, 'core/skills/factory-defaults/SKILL.md'), 'utf8');
const TEXT_FILE = /\.(md|ya?ml|json|tpl|mjs|ts)$/;
const SKIPPED_DIR = /(^|\/)(node_modules|fixtures|dist|coverage)$/;

/** Every text file under a directory, with its path relative to the repository. */
function listFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIPPED_DIR.test(path) ? [] : listFiles(path);
    return TEXT_FILE.test(name)
      ? [{ path: relative(ROOT, path), text: readFileSync(path, 'utf8') }]
      : [];
  });
}

const FACTORY_FILES = listFiles(FACTORY);
const AGENT_FILES = FACTORY_FILES.filter(file => file.path.startsWith('factory/core/agents/'));

/** `DEF-UI-13`, `DEF-ACC-02/03` and `DEF-DS-02…04` as the single ids they name. */
function expandIds(text) {
  const ids = [];
  for (const [, family, first, rest] of text.matchAll(
    /\bDEF-([A-Z0-9]+)-(\d{2})((?:(?:\/|…|\.\.\.|–)\d{2})*)/g
  )) {
    ids.push(`DEF-${family}-${first}`);
    const range = /^(?:…|\.\.\.|–)(\d{2})$/.exec(rest);
    if (range)
      for (let number = Number(first) + 1; number <= Number(range[1]); number += 1)
        ids.push(`DEF-${family}-${String(number).padStart(2, '0')}`);
    else for (const [, other] of rest.matchAll(/\/(\d{2})/g)) ids.push(`DEF-${family}-${other}`);
  }
  return ids;
}

const DEFINED_DEFAULTS = new Set(
  [...DEFAULTS.matchAll(/^### (DEF-[A-Z0-9]+-\d{2}) · /gm)].map(match => match[1])
);

test('every DEF-… id a file of the Factory names is an entry of factory-defaults', () => {
  const missing = FACTORY_FILES.flatMap(file =>
    expandIds(file.text)
      .filter(id => !DEFINED_DEFAULTS.has(id))
      .map(id => `${file.path}: ${id}`)
  );
  assert.deepEqual([...new Set(missing)], []);
});

test('every entry of factory-defaults names its layers and its source', () => {
  // "Never a question" holds the question gate's words only.
  const entries = DEFAULTS.split(/^## Never a question/m)[0]
    .split(/^(?=### DEF-)/m)
    .slice(1);
  const incomplete = entries
    .filter(entry => !/^- Layers: [a-z, -]+\. Source: /m.test(entry))
    .map(entry => entry.split('\n')[0]);
  assert.deepEqual(incomplete, []);
});

export { AGENT_FILES, FACTORY_FILES, expandIds, listFiles, ROOT, FACTORY };

/** The Factory's variables as the generated PRODUCT_CONFIG holds them (global and the domain's). */
function readVariables() {
  const script = `import { loadVariables, resolveConfig } from './apps/orchestrator/src/variables/product-variables.ts';
console.log(JSON.stringify(resolveConfig(loadVariables({ factoryRoot: '.', domain: 'booking', repoRoot: '/nonexistent' }))));`;
  const output = execFileSync(
    process.execPath,
    ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', script],
    {
      cwd: ROOT,
      encoding: 'utf8',
    }
  );
  return JSON.parse(output);
}

const VARIABLES = readVariables();
/** What a product adds at its gates: its identity and its brand's colours and fonts. */
const PRODUCT_ONLY = /^(identity\.|brand\.(colors|fonts)\b|roles$)/;
const VARIABLE_ROOTS = Object.keys(VARIABLES).join('|');
const NAMED_VARIABLE = new RegExp(
  `\`(?:PRODUCT_CONFIG\\.)?((?:${VARIABLE_ROOTS})\\.[A-Za-z][\\w.]*[A-Za-z0-9])\``,
  'g'
);

/**
 * Whether a path means a variable: \`ui.pattern\` is a task's UI brief and \`brand.surfaces\` the
 * designer's brand file, so under a root other artefacts share, its next key must be a variable's.
 */
const SHARED_ROOTS = new Set(['ui', 'brand']);
const FILE_NAME = /\.(ts|mjs|js|md|json|ya?ml|html|css)$/;
const isOurs = path => {
  if (FILE_NAME.test(path)) return false;
  const [root, key] = path.split('.');
  return !SHARED_ROOTS.has(root) || key in VARIABLES[root];
};

const resolvePath = path =>
  path
    .split('.')
    .reduce(
      (value, key) => (value && typeof value === 'object' ? value[key] : undefined),
      VARIABLES
    );

test('every variable a text of the Factory names by its path exists', () => {
  const unknown = FACTORY_FILES.flatMap(file =>
    [...file.text.matchAll(NAMED_VARIABLE)]
      .map(match => match[1])
      .filter(path => !PRODUCT_ONLY.test(path) && isOurs(path) && resolvePath(path) === undefined)
      .map(path => `${file.path}: ${path}`)
  );
  assert.deepEqual([...new Set(unknown)], []);
});

/**
 * Words that say the opposite of a variable's value. Run-8: "today by default" stayed in three
 * texts after the owner chose every booking (BUG-34), the calendar kept two months (BUG-02/31), the
 * texts kept "JPG or PNG" after WebP (BUG-15) and "one location" after many (REQ-26).
 */
const CLAIMS = [
  { variable: 'domain.desk.defaultPeriod', value: 'none', words: /\btoday by default\b/i },
  {
    variable: 'ui.calendarMonths',
    value: 1,
    words: /\btwo months\b|\b2 months\b|numberOfMonths\]?="?2|monthsShown:\s*2/i,
  },
  {
    variable: 'domain.staff.hotelsPerReceptionist',
    value: 'many',
    words: /\b(exactly one|a single|their own) location\b(?! or)|\bassigns each to a hotel\b/i,
  },
  {
    variable: 'photos.formats',
    value: ['image/jpeg', 'image/png', 'image/webp'],
    words: /\bJPG or PNG\b(?!,? or WebP)|\bJPEG or PNG\b(?! or WebP)/,
  },
  {
    variable: 'ui.buttonLabelMaxWords',
    value: 1,
    words: /«Залишити бронювання»|'Keep the booking'/,
  },
];

test('no text of the Factory says the opposite of a variable', () => {
  for (const claim of CLAIMS)
    assert.deepEqual(resolvePath(claim.variable), claim.value, claim.variable);
  const contradictions = FACTORY_FILES.flatMap(file =>
    // The question gate's keywords name what a question would ask, not what holds.
    CLAIMS.filter(claim => claim.words.test(file.text.replace(/^- Keywords:.*$/gm, ''))).map(
      claim => `${file.path}: ${claim.variable}`
    )
  );
  assert.deepEqual(contradictions, []);
});
