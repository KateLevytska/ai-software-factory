// What an agent is told and what the Factory accepts from it are one thing (owner, 24.11):
// run-8 found a `notes` channel the result schema refused, a handback the designer could not
// receive, a designer told to write mockups outside its bounds and gate descriptions that
// described older code. Each test pins one of those joints between the texts and the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const AGENTS = join(ROOT, 'factory/core/agents');
const SKILLS = join(ROOT, 'factory/core/skills');
const ROLES = readdirSync(AGENTS, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name);
const readAgent = (role, file) => readFileSync(join(AGENTS, role, file), 'utf8');
const readSkill = name => readFileSync(join(SKILLS, name, 'SKILL.md'), 'utf8');
const ORCHESTRATOR = join(ROOT, 'apps/orchestrator/src');

/** The roles a role may hand back to, from its io-contract.json. */
function readHandbackTargets(role) {
  const contract = JSON.parse(readAgent(role, 'io-contract.json'));
  return contract.output?.properties?.handback?.items?.properties?.to?.enum ?? [];
}

/** `solution-architect` → `SolutionArchitect`, the AgentRole member the code names. */
const toMember = role =>
  role
    .split('-')
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join('');

test('every role may hand back to the same roles, and each has a follow-up in the orchestrator', () => {
  const service = readFileSync(join(ORCHESTRATOR, 'orchestrator/backlog-service.ts'), 'utf8');
  const followUps = service.slice(
    service.indexOf('const FOLLOW_UP'),
    service.indexOf('export class')
  );
  const targets = ROLES.filter(role => role !== 'designer').map(role => [
    role,
    readHandbackTargets(role).join(','),
  ]);
  const expected = 'solution-architect,product-analyst,designer';
  assert.deepEqual(
    targets.filter(([, list]) => list !== expected),
    []
  );
  for (const target of expected.split(','))
    assert.match(followUps, new RegExp(`\\[AgentRole\\.${toMember(target)}\\]`), target);
});

test('no text sends an agent to a result field its contract does not have (run-8: notes)', () => {
  for (const role of ROLES) {
    const fields = Object.keys(
      JSON.parse(readAgent(role, 'io-contract.json')).output?.properties ?? {}
    );
    const text = readAgent(role, 'agent.md');
    const named = [...text.matchAll(/\b(?:in|into) (?:the result's )?`([a-z][A-Za-z]+)`/g)]
      .map(match => match[1])
      .filter(field =>
        ['notes', 'openQuestions', 'questions', 'handback', 'checkDefects'].includes(field)
      );
    assert.deepEqual(
      named.filter(field => !fields.includes(field)),
      [],
      role
    );
  }
  assert.doesNotMatch(readSkill('factory-defaults'), /\b(?:in|into) (?:the result's )?`notes`/);
});

test('the designer writes only where its boundaries let it (run-8: mockups outside them)', () => {
  const agent = readAgent('designer', 'agent.md');
  const line = agent.split('\n').find(text => text.startsWith('- Write only under'));
  const allowed = [...line.matchAll(/`((?:frontend|docs)\/[^`]+\/)`/g)].map(match => match[1]);
  const written = ['screen-design', 'brand-design'].flatMap(name =>
    [...readSkill(name).matchAll(/`((?:frontend\/public|docs)\/[^`\s]+)`/g)].map(match => match[1])
  );
  assert.ok(allowed.length >= 4, allowed.join(', '));
  assert.deepEqual(
    written.filter(path => !allowed.some(prefix => path.startsWith(prefix))),
    []
  );
});

test('every gate a validation.yaml names is one the Quality Service runs', () => {
  const config = readFileSync(join(ORCHESTRATOR, 'quality/gate-config.ts'), 'utf8');
  const known = new Set(
    [...config.matchAll(/^\s+\w+ = '([a-z0-9-]+)',$/gm)].map(match => match[1])
  );
  // Kinds the service runs from the yaml alone: a command, a suite, coverage, a diff, defects.
  const generic = new Set(['command', 'suite', 'coverage', 'diff', 'defects']);
  const unknown = ROLES.flatMap(role =>
    [...readAgent(role, 'validation.yaml').matchAll(/- id: ([a-z0-9-]+)\n\s+kind: ([a-z]+)/g)]
      .filter(([, id, kind]) => !known.has(id) && !generic.has(kind))
      .map(([, id, kind]) => `${role}: ${id} (${kind})`)
  );
  assert.deepEqual(unknown, []);
});

test('a gate description does not ask for what the gate does not check (run-8: "status covered")', () => {
  const stale = [
    /status covered and at least one test/,
    /Every AC is checked/,
    /review agent \(Q_agent\) before DONE/,
  ];
  const found = ROLES.flatMap(role => {
    const text = readAgent(role, 'validation.yaml');
    return stale.filter(pattern => pattern.test(text)).map(pattern => `${role}: ${pattern}`);
  });
  assert.deepEqual(found, []);
});
