// QA writes its tests by the same standard the QA reviewer judges them by (24.11): one table,
// qa-review-standard. Run-8: the reviewer cited QA-DEF-03 six times, a rule QA's checklist never
// named; its own table and QA's checklist had drifted apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STACK = join(ROOT, 'factory/stacks/qa-playwright');
const STANDARD = readFileSync(join(STACK, 'skills/qa-review-standard/SKILL.md'), 'utf8');
const RULE = /^### (QA-[A-Z]+-\d{2}) · (auto|review)\s*$/gm;
const QA_ID = /\bQA-[A-Z]+-\d{2}\b/g;

const conventions = readdirSync(join(STACK, 'conventions'))
  .filter(name => name.endsWith('.md'))
  .flatMap(name => [...readFileSync(join(STACK, 'conventions', name), 'utf8').matchAll(RULE)]);
const tableRows = text => text.split('\n').filter(line => /^\| .*QA-[A-Z]+-\d{2}/.test(line));
const standardIds = new Set(tableRows(STANDARD).flatMap(line => line.match(QA_ID) ?? []));

test('every review rule of the QA stack is a row of the standard', () => {
  const review = conventions.filter(match => match[2] === 'review').map(match => match[1]);
  assert.deepEqual(
    review.filter(id => !standardIds.has(id)),
    []
  );
});

test('the standard names only rules the conventions have', () => {
  const known = new Set(conventions.map(match => match[1]));
  assert.deepEqual(
    [...standardIds].filter(id => !known.has(id)),
    []
  );
});

test('the QA agent and the QA reviewer both load it, and neither keeps a table of its own', () => {
  for (const role of ['qa-agent', 'qa-reviewer']) {
    const agent = readFileSync(join(ROOT, 'factory/core/agents', role, 'agent.md'), 'utf8');
    assert.match(agent, /^ {2}- qa-review-standard$/m, `${role} loads qa-review-standard`);
    assert.deepEqual(tableRows(agent), [], `${role} keeps no rule table of its own`);
  }
  const design = readFileSync(join(STACK, 'skills/qa-test-design/SKILL.md'), 'utf8');
  const checklist = design.slice(design.indexOf('## Checklist before you finish'));
  assert.deepEqual(
    tableRows(checklist.slice(0, checklist.indexOf('\n## ', 1))),
    [],
    'the checklist of qa-test-design is the standard'
  );
});
