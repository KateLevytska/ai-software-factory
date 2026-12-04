// The product's documentation (24.11): use cases and rules read from where they live, each linked to
// the tasks that name it or whose review or QA cites it, like Jira's links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { RuleFamily, TaskState } from '../../../../packages/contracts/src/index.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { buildProductDocs, readDecisions, readRuleSections } from './product-docs.ts';

const FACTORY_ROOT = resolve(import.meta.dirname, '../../../..');

test('a rule section is its heading and the text under it, up to the next heading', () => {
  const rules = readRuleSections(
    [
      '# Invariants',
      '### BKG-INV-001 — No overlapping active bookings',
      '**Statement.** One booking per unit and night.',
      '',
      '### FE-TW-03 · auto',
      'Colours are tokens.',
      '## Not a rule',
      'tail',
    ].join('\n')
  );
  assert.deepEqual(rules, [
    {
      id: 'BKG-INV-001',
      title: 'No overlapping active bookings',
      text: '**Statement.** One booking per unit and night.',
    },
    { id: 'FE-TW-03', title: 'auto', text: 'Colours are tokens.' },
  ]);
});

test("the docs read every family of the project's rules and link them to tasks", () => {
  const [first, second] = HOTEL_TASKS;
  const rule = first!.domainRules[0]!;
  const docs = buildProductDocs(
    {
      factoryRoot: FACTORY_ROOT,
      domain: 'booking',
      stacks: ['angular22-primeng-tailwind', 'fastify-postgres', 'qa-playwright'],
      repoRoot: null,
    },
    {
      goals: [],
      roles: [],
      outOfScope: [],
      useCases: [
        { id: 'UC-1', title: 'Search', actor: 'GUEST', acceptance: ['finds rooms'], rules: [rule] },
      ],
    },
    {
      tasks: [
        { ...first!, covers: ['UC-1'], state: TaskState.Done },
        { ...second!, domainRules: [] },
      ],
      citedBy: new Map([[second!.id, new Set([rule])]]),
    }
  );
  const families = new Set(docs.rules.map(entry => entry.family));
  assert.deepEqual(
    [...families].sort(),
    [RuleFamily.Convention, RuleFamily.Defaults, RuleFamily.Domain].sort()
  );
  assert.ok(docs.rules.some(entry => entry.id === 'DEF-IMG-01'));
  assert.ok(docs.rules.some(entry => entry.id === 'QA-API-02'));
  const linked = docs.rules.find(entry => entry.id === rule);
  assert.deepEqual(
    linked?.tasks.map(task => `${task.id}:${task.via}`),
    [`${first!.id}:task`, `${second!.id}:finding`]
  );
  assert.deepEqual(
    docs.useCases[0]?.tasks.map(task => task.id),
    [first!.id]
  );
});

test("the architecture's cross-cutting decisions are its table's rows, with the rules they name", () => {
  const decisions = readDecisions(
    [
      '## Cross-cutting decisions',
      '',
      '| Topic | Decision |',
      '| ----- | -------- |',
      '| Time (BKG-INV-004) | Every local date in the hotel zone (DEF-SEC-03 aside). |',
      '',
      '## Operations by use case',
      '| GET /x | UC-1 |',
    ].join('\n')
  );
  assert.deepEqual(decisions, [
    {
      topic: 'Time (BKG-INV-004)',
      decision: 'Every local date in the hotel zone (DEF-SEC-03 aside).',
      rules: ['BKG-INV-004', 'DEF-SEC-03'],
    },
  ]);
});
