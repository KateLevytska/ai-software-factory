import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentRole, type Task } from '../../../../packages/contracts/src/index.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { FACTORY_ROOT } from '../factory.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { AgentPrompt } from './claude/agent-prompt.ts';
import { RoleDefinitions } from './claude/role-definitions.ts';
import type { AgentRunRequest } from './provider.ts';

const builder = new ContextBuilder({
  factoryRoot: FACTORY_ROOT,
  domain: 'booking',
  project: 'hotel-booking',
  stacks: {
    [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
    [AgentRole.BackendAgent]: 'fastify-postgres',
    [AgentRole.QaAgent]: 'qa-playwright',
  },
});
const roles = new RoleDefinitions({ factoryRoot: FACTORY_ROOT, env: {}, defaultModel: 'sonnet' });
const prompts = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' });
const requestFor = (task: Task): AgentRunRequest =>
  ({
    task,
    runId: `R-${task.id}-1`,
    role: task.role,
    attempt: 1,
    context: builder.build(task),
    feedback: null,
    related: [],
  }) as AgentRunRequest;
const tasksOf = (role: AgentRole): Task[] => HOTEL_TASKS.filter(task => task.role === role);

test('the role’s part of the prompt is the same text for every task of the role (run-12: the prompt cache)', () => {
  for (const role of [AgentRole.FrontendAgent, AgentRole.BackendAgent]) {
    const definition = roles.findRole(role);
    const parts = tasksOf(role).map(task => prompts.buildPromptParts(requestFor(task), definition));
    assert.ok(parts.length > 2, role);
    assert.equal(new Set(parts.map(part => part.stable)).size, 1, `${role}: one stable text`);
    assert.ok(new Set(parts.map(part => part.perTask)).size > 1, `${role}: tasks differ after it`);
    assert.match(
      parts[0]!.stable,
      /# Your role[\s\S]+## result-format \(core\)[\s\S]+# Output contract/
    );
  }
});

test('the two parts hold what the one prompt held: no knowledge file is lost or doubled', () => {
  const task = tasksOf(AgentRole.FrontendAgent)[1]!;
  const definition = roles.findRole(task.role);
  const request = requestFor(task);
  const whole = prompts.buildSystemPrompt(request, definition);
  const { stable, perTask } = prompts.buildPromptParts(request, definition);
  const listFiles = (text: string): string[] =>
    [...text.matchAll(/^## (\S+) \((?:core|stack|domain|local|artifact|task)\)$/gm)].map(
      match => match[1] ?? ''
    );
  assert.deepEqual([...listFiles(stable), ...listFiles(perTask)].sort(), listFiles(whole).sort());
  assert.ok(listFiles(stable).includes('factory-defaults') && listFiles(perTask).length > 0);
});
