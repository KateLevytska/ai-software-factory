import { describe, it, expect } from 'vitest';
import type { FactoryEvent } from '@contracts';
import { describeEvent } from './describe-event.util';
import { BRAND_VARIANTS_CHANGE, BrandVariantsState, EventType } from '@contracts';

const buildEvent = (type: FactoryEvent['type'], data: Record<string, unknown>): FactoryEvent => ({
  seq: 1,
  ts: '',
  type,
  projectId: 'p',
  taskId: 'F-01',
  runId: 'R-F-01-1',
  data,
});

describe('describeEvent', () => {
  it('describes state changes with their reason', () => {
    expect(
      describeEvent(
        buildEvent(EventType.TaskStateChanged, {
          from: 'VALIDATING',
          to: 'REWORK',
          attempt: 1,
          cause: 'quality',
          reason: 'tests: AC-1 failed',
        })
      )
    ).toBe(
      'Attempt 1 did not pass the tests — AC-1 failed. The agent fixes it in the next attempt.'
    );
    expect(
      describeEvent(
        buildEvent(EventType.TaskStateChanged, {
          from: 'IN_PROGRESS',
          to: 'BLOCKED',
          cause: 'handback',
          reason: 'handback to solution-architect: the contract has no sign-in',
        })
      )
    ).toBe(
      'Stopped, needs you: it needs another role first — solution-architect: the contract has no sign-in'
    );
  });

  it('describes what the factory fixed in its environment and what needs a person', () => {
    expect(
      describeEvent(
        buildEvent(EventType.EnvironmentChecked, {
          fixed: ['created the database "hotel"'],
          problems: [],
        })
      )
    ).toBe('The factory fixed its environment: created the database "hotel"');
    expect(
      describeEvent(
        buildEvent(EventType.EnvironmentChecked, {
          fixed: [],
          problems: ['Docker is not running: start Docker Desktop'],
        })
      )
    ).toBe('Environment needs you: Docker is not running: start Docker Desktop');
    expect(
      describeEvent(
        buildEvent(EventType.TaskStateChanged, {
          from: 'VALIDATING',
          to: 'BLOCKED',
          attempt: 1,
          cause: 'environment',
          reason: 'environment (checks): migrations: connect ECONNREFUSED 127.0.0.1:5432',
        })
      )
    ).toContain(
      "the factory's environment failed, not the code (no rework spent) — migrations: connect ECONNREFUSED"
    );
  });

  it('shows the failing gate detail only for failures', () => {
    expect(
      describeEvent(
        buildEvent(EventType.QualityCheck, { gate: 'lint', outcome: 'pass', detail: 'ok' })
      )
    ).toBe('Check lint: pass');
    expect(
      describeEvent(
        buildEvent(EventType.QualityCheck, { gate: 'tests', outcome: 'fail', detail: 'AC-1' })
      )
    ).toBe('Check failed: the tests · AC-1');
  });

  it('marks scaffolded files with their template', () => {
    expect(
      describeEvent(
        buildEvent(EventType.RunFileChanged, {
          change: 'added',
          path: 'a.ts',
          scaffoldedBy: 'tpl-feature-page',
        })
      )
    ).toBe('added a.ts · tpl-feature-page');
  });

  it('formats costs and human comments', () => {
    expect(
      describeEvent(
        buildEvent(EventType.RunFinished, { status: 'succeeded', costUsd: 0.1234, summary: 'Done' })
      )
    ).toBe('Run succeeded · $0.123 · Done');
    expect(
      describeEvent(buildEvent(EventType.HumanDecision, { kind: 'correct', comment: 'warmer' }))
    ).toBe('You: correct · “warmer”');
  });

  it('marks review runs and describes created tasks and artifact versions', () => {
    expect(
      describeEvent(
        buildEvent(EventType.RunStarted, { role: 'review-agent', attempt: 1, model: 'm' })
      )
    ).toBe('Review Agent started · m');
    expect(
      describeEvent(
        buildEvent(EventType.TaskCreated, {
          role: 'backend-agent',
          title: 'My bookings API',
          source: 'A-02',
        })
      )
    ).toBe('Task created · backend-agent · My bookings API · from A-02');
    expect(
      describeEvent(
        buildEvent(EventType.ArtifactVersioned, {
          id: 'api-contract@2',
          path: 'contracts/openapi.yaml',
        })
      )
    ).toBe('Artifact api-contract@2 · contracts/openapi.yaml');
  });

  it('shows tool results, refusals of the factory and repository steps with repository paths', () => {
    expect(
      describeEvent(
        buildEvent(EventType.RunToolCall, {
          tool: 'Read',
          input: '/Users/k/Local Sites/x/workspace/hotel-booking-app/docs/product/backlog.md',
        })
      )
    ).toBe('Read · docs/product/backlog.md');
    expect(
      describeEvent(
        buildEvent(EventType.RunToolResult, {
          tool: 'Bash',
          outcome: 'denied',
          detail: '[factory policy] no network access',
        })
      )
    ).toBe('Bash denied by the factory · no network access');
    expect(
      describeEvent(
        buildEvent(EventType.RunToolResult, { tool: 'Read', outcome: 'ok', detail: '' })
      )
    ).toBe('Read ✓');
    expect(
      describeEvent(
        buildEvent(EventType.RepoChanged, { action: 'merge', branch: 'task/b-05-book' })
      )
    ).toBe('Merged task/b-05-book into main');
  });

  it('describes each shape of a task update: effort, priority, brand variants, renumbered ids, a restart', () => {
    const update = (data: Record<string, unknown>) =>
      describeEvent(buildEvent(EventType.TaskUpdated, data));
    expect(update({ effort: 'high' })).toBe('Effort set to high');
    expect(update({ priority: 'high', from: 'medium' })).toBe('Priority medium → high');
    expect(
      update({
        change: BRAND_VARIANTS_CHANGE,
        runId: 'R-D-01-variants-2',
        state: BrandVariantsState.Drawn,
      })
    ).toBe('Brand variants are drawn · R-D-01-variants-2');
    expect(
      update({
        change: BRAND_VARIANTS_CHANGE,
        runId: 'R-D-01-variants-3',
        state: BrandVariantsState.Failed,
      })
    ).toBe('Brand variants failed · R-D-01-variants-3');
    expect(update({ change: 'backlog ids renumbered', moved: { 'F-03': 'F-07' } })).toBe(
      'backlog ids renumbered · F-03 → F-07'
    );
    expect(
      update({ change: 'the agent ran out of turns before its result: its session goes on once' })
    ).toBe('the agent ran out of turns before its result: its session goes on once');
    expect(update({})).toBe('Task updated');
  });
});
