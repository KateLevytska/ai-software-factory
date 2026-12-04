import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter, parseConventions, checkFactory } from './check-skills.mjs';

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'factory-'));
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

const NAMING = [
  '# FE-NAME — Naming',
  '',
  '[Index](README.md)',
  '',
  '### FE-NAME-01 · auto',
  '',
  'Files are kebab-case.',
  '',
  '### FE-NAME-02 · review',
  '',
  'Classes have no suffix.',
].join('\n');

const INDEX = [
  '# Conventions',
  '',
  '| Section | Topic | Rules | Auto |',
  '| --- | --- | --- | --- |',
  '| [FE-NAME](01-naming.md) | Naming | 2 | 1 |',
].join('\n');

const conventions = (naming = NAMING, index = INDEX) => ({
  'factory/stacks/s1/conventions/01-naming.md': naming,
  'factory/stacks/s1/conventions/README.md': index,
});

const skill = (name, body = 'Follow FE-NAME-01.') =>
  `---\nname: ${name}\ndescription: Gives naming rules. Use when creating files.\n---\n\n# Naming\n\nRules: FE-NAME-01.\n\n${body}\n`;

test('parseFrontmatter reads keys and body', () => {
  const fm = parseFrontmatter('---\nname: a\ndescription: "b c"\n---\nbody');
  assert.deepEqual(fm.data, { name: 'a', description: 'b c' });
  assert.equal(fm.body, 'body');
  assert.equal(parseFrontmatter('no frontmatter'), null);
});

test('parseConventions reads section, rules and duplicates', () => {
  const { section, rules, duplicates } = parseConventions(`${NAMING}\n\n### FE-NAME-01 · auto\n`);
  assert.equal(section, 'FE-NAME');
  assert.equal(rules.get('FE-NAME-02'), 'review');
  assert.deepEqual(duplicates, ['FE-NAME-01']);
});

test('rule outside its section and stale index counts are errors', () => {
  const root = fixture(
    conventions(
      `${NAMING}\n\n### FE-COMP-01 · auto\n\nOnPush.`,
      INDEX.replace('| 2 | 1 |', '| 5 | 1 |')
    )
  );
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('FE-COMP-01 does not belong to section FE-NAME')));
  assert.ok(errors.some(e => e.includes('FE-NAME row says')));
  rmSync(root, { recursive: true });
});

test('section missing from the index is an error', () => {
  const root = fixture(conventions(NAMING, '# Conventions\n'));
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('section FE-NAME is not listed')));
  rmSync(root, { recursive: true });
});

test('valid factory passes', () => {
  const root = fixture({
    ...conventions(),
    'factory/stacks/s1/checks/enforcement.json': JSON.stringify({
      rules: { 'FE-NAME-01': [{ by: 'eslint', rule: 'x' }] },
    }),
    'factory/stacks/s1/skills/fe-naming/SKILL.md': skill('fe-naming'),
  });
  const { errors, stats } = checkFactory(root);
  assert.deepEqual(errors, []);
  assert.equal(stats.skills, 1);
  rmSync(root, { recursive: true });
});

test('detects name/folder mismatch, unknown rule id and broken link', () => {
  const root = fixture({
    ...conventions(),
    'factory/stacks/s1/skills/fe-naming/SKILL.md': skill(
      'fe-names',
      'See FE-NAME-99 and [x](references/missing.md).'
    ),
  });
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('must equal folder')));
  assert.ok(errors.some(e => e.includes('unknown rule id FE-NAME-99')));
  assert.ok(errors.some(e => e.includes('broken link')));
  rmSync(root, { recursive: true });
});

test('skill names are unique among the skills one agent sees, not across alternative stacks', () => {
  const root = fixture({
    ...conventions(),
    'factory/stacks/s1/skills/fe-naming/SKILL.md': skill('fe-naming', 'Name the files.'),
    'factory/stacks/s2/skills/fe-naming/SKILL.md': skill('fe-naming', 'Name the files.'),
    'factory/stacks/s2/skills/code-review/SKILL.md': skill('code-review', 'Review the code.'),
    'factory/core/skills/code-review/SKILL.md': skill('code-review', 'Review the code.'),
  });
  const duplicates = checkFactory(root).errors.filter(e => e.includes('duplicate skill name'));
  assert.equal(duplicates.length, 1, duplicates.join('\n'));
  assert.match(duplicates[0], /"code-review"/, 'a stack skill may not shadow a core skill');
  rmSync(root, { recursive: true });
});

test('detects agent without companions', () => {
  const root = fixture({
    'factory/core/agents/frontend-agent/agent.md':
      '---\nname: frontend-agent\ndescription: d\ntools: Read\nversion: 0.1.0\n---\nUse `fe-skill-index`.\n',
  });
  const { errors, warnings } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('missing io-contract.json')));
  assert.ok(errors.some(e => e.includes('missing validation.yaml')));
  assert.ok(warnings.some(w => w.includes('"fe-skill-index"')));
  rmSync(root, { recursive: true });
});

test('the real factory has no errors', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { errors } = checkFactory(root);
  assert.deepEqual(errors, []);
});

test('parseFrontmatter reads YAML lists and skips comments', () => {
  const fm = parseFrontmatter(
    '---\nname: a # trailing\n# comment\nskills:\n  - one\n  - "two"\ntools: Read, Bash\n---\nbody'
  );
  assert.equal(fm.data.name, 'a');
  assert.deepEqual(fm.data.skills, ['one', 'two']);
  assert.equal(fm.data.tools, 'Read, Bash');
});

test('agent listing the Skill tool is an error; preloaded skills are checked', () => {
  const root = fixture({
    'factory/core/agents/a-agent/agent.md':
      '---\nname: a-agent\ndescription: d\ntools: Read, Skill\nversion: 0.1.0\nskills:\n  - fe-missing\n---\nBody.\n',
    'factory/core/agents/a-agent/io-contract.json': '{"input":{},"output":{}}',
    'factory/core/agents/a-agent/validation.yaml': 'gates: []\n',
  });
  const { errors, warnings } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('instead of listing the Skill tool')));
  assert.ok(warnings.some(w => w.includes('"fe-missing"')));
  rmSync(root, { recursive: true });
});

test('skill spec limits: reserved word, second person, length', () => {
  const long = Array.from({ length: 501 }, () => 'line').join('\n');
  const root = fixture({
    'factory/core/skills/claude-helper/SKILL.md':
      '---\nname: claude-helper\ndescription: You can use this to help.\n---\n' + long,
  });
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('reserved word')));
  assert.ok(errors.some(e => e.includes('exceeds 500 lines')));
  assert.ok(errors.some(e => e.includes('third person')));
  rmSync(root, { recursive: true });
});

test('skill frame: title, rules line, one name per section kind, no history, no copied convention (case 64)', () => {
  const copied =
    'Files and folders are kebab-case and every component file uses the same base name.';
  const root = fixture({
    ...conventions(),
    'factory/stacks/s1/conventions/09-extra.md': `# FE-EXTRA — Extra\n\n### FE-EXTRA-01 · review\n\n${copied}\n`,
    'factory/stacks/s1/skills/fe-good/SKILL.md': skill('fe-good', '## Checklist\n\n- Name it.'),
    'factory/stacks/s1/skills/fe-bad/SKILL.md':
      '---\nname: fe-bad\ndescription: Gives names. Use when naming.\n---\n\nNo title.\n\n## Never\n\nAdded after a run (run-3, case 52).\n\n' +
      copied +
      '\n',
    'factory/stacks/s1/skills/fe-vague/SKILL.md':
      '---\nname: fe-vague\ndescription: Gives names to files.\n---\n\n# Vague\n\nRules: FE-NAME-01.\n',
  });
  const { errors } = checkFactory(root);
  const of = name => errors.filter(error => error.includes(`/${name}/`));
  assert.deepEqual(of('fe-good'), []);
  for (const expected of [
    'starts with "# <title>"',
    'names the rules',
    '"## Never" → "## Don\'t"',
    'history',
    'copies a convention',
  ])
    assert.ok(
      of('fe-bad').some(error => error.includes(expected)),
      expected
    );
  assert.ok(of('fe-vague').some(error => error.includes('when to use it')));
  rmSync(root, { recursive: true });
});

test('auto rules need an enforcer; mapped checks must exist', () => {
  const root = fixture({
    ...conventions(),
    'factory/stacks/s1/checks/enforcement.json': JSON.stringify({
      rules: { 'FE-NAME-01': [{ by: 'checks' }], 'FE-NAME-02': [{ by: 'eslint', rule: 'x' }] },
    }),
    'factory/stacks/s1/checks/run.mjs': "export const CHECKS = {\n  'FE-NAME-03': ctx => [],\n};\n",
  });
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('FE-NAME-02 is a review rule')));
  assert.ok(errors.some(e => e.includes('FE-NAME-01 is mapped to checks but')));
  assert.ok(errors.some(e => e.includes('check FE-NAME-03 is missing from enforcement.json')));
  rmSync(root, { recursive: true });
});

test('domain rule ids must exist and domain skills stay stack-independent', () => {
  const root = fixture({
    'factory/domains/d1/invariants.md': '### BKG-INV-001 — No overlap\n\nText.\n',
    'factory/domains/d1/skills/booking-x/SKILL.md':
      '---\nname: booking-x\ndescription: Describes X. Use when Y.\n---\n\nSee BKG-INV-001 and BKG-INV-009. Build it with Angular.\n',
  });
  const { errors } = checkFactory(root);
  assert.ok(errors.some(e => e.includes('unknown domain rule BKG-INV-009')));
  assert.ok(!errors.some(e => e.includes('BKG-INV-001')));
  assert.ok(errors.some(e => e.includes('mentions "Angular"')));
  rmSync(root, { recursive: true });
});

test('a review rule no skill of the index reaches is an error; a cited range passes (case 46)', () => {
  const stack = {
    ...conventions(),
    'factory/stacks/s1/stack.yaml': 'id: s1\nskillIndex: fe-skill-index\n',
    'factory/stacks/s1/checks/enforcement.json': JSON.stringify({
      rules: { 'FE-NAME-01': [{ by: 'eslint', rule: 'x' }] },
    }),
    'factory/stacks/s1/skills/fe-skill-index/SKILL.md': skill(
      'fe-skill-index',
      'Always: `fe-naming`.'
    ),
  };
  const silent = fixture({
    ...stack,
    'factory/stacks/s1/skills/fe-naming/SKILL.md': skill('fe-naming'),
  });
  assert.ok(
    checkFactory(silent).errors.some(e => e.includes('review rule FE-NAME-02 is in no skill'))
  );
  rmSync(silent, { recursive: true });
  const cited = fixture({
    ...stack,
    'factory/stacks/s1/skills/fe-naming/SKILL.md': skill(
      'fe-naming',
      'Follow FE-NAME-01 … FE-NAME-02.'
    ),
  });
  assert.deepEqual(checkFactory(cited).errors, []);
  rmSync(cited, { recursive: true });
});
