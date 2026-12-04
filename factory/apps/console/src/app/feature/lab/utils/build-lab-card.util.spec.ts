import { describe, it, expect } from 'vitest';
import { AgentRole, LabStepKind, LabVerdict, RunStatus, TaskState } from '@contracts';
import type { LabExperimentView, LabStep } from '@contracts';
import { buildRun, buildTask } from '../../../testing/factory-builders';
import { buildLabCard } from './build-lab-card.util';

const START = '2026-11-21T10:00:00.000Z';
const NOW = Date.parse('2026-11-21T10:02:00.000Z');

const buildStep = (index: number, change: Partial<LabStep>): LabStep => ({
  index,
  role: AgentRole.FrontendAgent,
  kind: LabStepKind.Execute,
  runId: `R-LAB-01-${index}`,
  status: RunStatus.Succeeded,
  startedAt: START,
  endedAt: '2026-11-21T10:01:00.000Z',
  summary: 'done',
  gates: null,
  verdict: null,
  findings: null,
  feedback: null,
  ...change,
});

const experiment: LabExperimentView = {
  id: 'LAB-01',
  sourceTaskId: 'F-04',
  task: {
    ...buildTask('LAB-01', AgentRole.FrontendAgent, TaskState.Created),
    title: 'F-04 · Offers',
  },
  branch: 'task/lab-01-f-04-offers',
  createdAt: START,
  steps: [
    buildStep(1, { gates: { passed: false, total: 4, failed: ['lint'], reason: 'lint failed' } }),
    buildStep(2, {
      role: AgentRole.FrontendReviewer,
      kind: LabStepKind.Review,
      runId: 'R-LAB-01-2-review',
      verdict: LabVerdict.ChangesRequested,
      findings: { blocking: 1 },
    }),
    buildStep(3, { status: RunStatus.Running, endedAt: null }),
  ],
  runs: [
    buildRun({
      id: 'R-LAB-01-1',
      taskId: 'LAB-01',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Succeeded,
      costUsd: 0.5,
    }),
    buildRun({
      id: 'R-LAB-01-2-review',
      taskId: 'LAB-01',
      role: AgentRole.FrontendReviewer,
      status: RunStatus.Succeeded,
      costUsd: 0.25,
    }),
  ],
  running: true,
  testMode: true,
  draft: null,
  eligible: [AgentRole.FrontendAgent, AgentRole.FrontendReviewer],
  reports: {
    'R-LAB-01-2-review': [
      {
        index: 0,
        severity: 'blocking',
        rule: 'BKG-INV-004',
        file: 'a.ts',
        message: 'nights in UTC',
        acId: null,
        caseId: null,
      },
    ],
  },
};

describe('buildLabCard', () => {
  const card = buildLabCard(experiment, { analytics: [], now: NOW });

  it('shows the checks that passed out of all and names the failed ones', () => {
    expect(card.rows[0]?.checks).toBe('3/4');
    expect(card.rows[0]?.checksPassed).toBe(false);
    expect(card.rows[0]?.failedChecks).toBe('lint');
  });

  it('shows the verdict with the findings by severity, and the report of a review only', () => {
    expect(card.rows[1]?.review).toBe('changes requested · 1 blocking');
    expect(card.rows[1]?.findings?.[0]?.rule).toBe('BKG-INV-004');
    expect(card.rows[0]?.findings).toBeNull();
  });

  it('times a running step until now and a run-less step without cost', () => {
    expect(card.rows[2]?.running).toBe(true);
    expect(card.rows[2]?.time).toBe('2 min');
    expect(card.rows[2]?.cost).toBe('$0.000');
  });

  it('sums the cost of every run and offers the agents that can go next', () => {
    expect(card.total.cost).toBe('$0.750');
    expect(card.agents.map(agent => agent.label)).toEqual(['Frontend Agent', 'Frontend Reviewer']);
    expect(card.hasVerification).toBe(false);
    expect(card.testMode).toBe(true);
    expect(card.base).toBe('Main of the run');
    expect(card.draft).toBeNull();
  });
});
