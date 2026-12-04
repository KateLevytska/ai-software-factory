import { describe, it, expect } from 'vitest';
import type { ProjectSummary } from '@contracts';
import { buildRun, buildTask } from '../../testing/factory-builders';
import { describeTaskStanding } from './describe-task-standing.util';
import { AgentRole, ReworkCheck, TaskState, RunStatus, RunPurpose } from '@contracts';

const buildProject = (
  running: boolean
): Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'> => ({
  running,
  limits: { 'backend-agent': 2, 'frontend-agent': 2 },
  concurrency: { total: 4, perRole: 1 },
});

describe('taskStanding', () => {
  const a01 = {
    ...buildTask('A-01', AgentRole.SolutionArchitect, TaskState.InProgress),
    title: 'Architecture',
  };
  const p02 = {
    ...buildTask('P-02', AgentRole.ProductAnalyst, TaskState.Created),
    dependsOn: ['A-01'],
    attempt: 0,
  };

  it('a task that waits for another one is blocked by it, with the reason', () => {
    const standing = describeTaskStanding(p02, {
      tasks: [a01, p02],
      runs: [],
      project: buildProject(true),
    });
    expect(standing.hold).toEqual({
      label: 'Blocked by A-01',
      detail: 'Waits for A-01 · Architecture (In progress)',
    });
    expect(standing.counters).toBe('not started');
  });

  it('a ready task is queued while its role is busy, and says so while the factory is paused', () => {
    const b02 = buildTask('B-02', AgentRole.BackendAgent, TaskState.InProgress);
    const b03 = { ...buildTask('B-03', AgentRole.BackendAgent, TaskState.Open), attempt: 0 };
    const runs = [
      buildRun({
        id: 'R-B-02-1',
        taskId: 'B-02',
        role: AgentRole.BackendAgent,
        status: RunStatus.Running,
      }),
    ];
    expect(
      describeTaskStanding(b03, { tasks: [b02, b03], runs, project: buildProject(true) }).hold
    ).toEqual({
      label: 'Queued',
      detail: 'Backend Agent: one agent per role at a time; now: B-02',
    });
    const rework = { ...buildTask('F-01', AgentRole.FrontendAgent, TaskState.Rework), attempt: 2 };
    expect(
      describeTaskStanding(rework, { tasks: [rework], runs: [], project: buildProject(false) }).hold
    ).toEqual({
      label: 'Rework · queued',
      detail: 'the factory is paused — press Start',
    });
  });

  it('a task of the role in review leaves the slot free: only the reviewer works (case 63)', () => {
    const b02 = buildTask('B-02', AgentRole.BackendAgent, TaskState.Review);
    const b03 = { ...buildTask('B-03', AgentRole.BackendAgent, TaskState.Open), attempt: 0 };
    const runs = [
      {
        ...buildRun({
          id: 'R-B-02-1-review',
          taskId: 'B-02',
          role: AgentRole.BackendReviewer,
          status: RunStatus.Running,
        }),
        purpose: RunPurpose.Review,
      },
    ];
    expect(
      describeTaskStanding(b03, { tasks: [b02, b03], runs, project: buildProject(true) }).hold
    ).toEqual({ label: 'Queued', detail: 'starts in a moment' });
  });

  it('a running run is named by what it does; counters separate runs, reworks left and handbacks', () => {
    const t04 = {
      ...buildTask('F-04', AgentRole.FrontendAgent, TaskState.Review),
      attempt: 2,
      handbacks: 1,
    };
    const runs = [
      buildRun({
        id: 'R-F-04-1',
        taskId: 'F-04',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Failed,
      }),
      buildRun({
        id: 'R-F-04-2',
        taskId: 'F-04',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Succeeded,
      }),
      {
        ...buildRun({
          id: 'R-F-04-2-review',
          taskId: 'F-04',
          role: AgentRole.FrontendReviewer,
          status: RunStatus.Running,
        }),
        purpose: RunPurpose.Review,
      },
    ];
    const standing = describeTaskStanding(t04, { tasks: [t04], runs, project: buildProject(true) });
    expect(standing.hold).toBeNull();
    expect(standing.active).toMatchObject({ role: 'frontend-reviewer', label: 'reviewing' });
    expect(standing.counters).toBe('run 2 · 1 auto-rework(s) left · 1 handback(s)');
  });

  it('counts only content reworks: attempts spent on the environment or on questions leave the limit untouched', () => {
    const t01 = {
      ...buildTask('F-01', AgentRole.FrontendAgent, TaskState.Review),
      attempt: 6,
      reworks: 0,
    };
    const runs = [1, 2, 3, 4, 5, 6].map(value =>
      buildRun({
        id: `R-F-01-${value}`,
        taskId: 'F-01',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Succeeded,
      })
    );
    expect(
      describeTaskStanding(t01, { tasks: [t01], runs, project: buildProject(true) }).counters
    ).toContain('2 auto-rework(s) left');
  });

  it('counts the reworks left of the check nearest to its limit: each check has its own (W-1)', () => {
    const f02 = {
      ...buildTask('F-02', AgentRole.FrontendAgent, TaskState.InTest),
      attempt: 4,
      reworks: 3,
      reworksBy: { [ReworkCheck.Gates]: 1, [ReworkCheck.Review]: 1, [ReworkCheck.Design]: 1 },
    };
    const runs = [
      buildRun({
        id: 'R-F-02-1',
        taskId: 'F-02',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Succeeded,
      }),
    ];
    expect(
      describeTaskStanding(f02, { tasks: [f02], runs, project: buildProject(true) }).reworksLeft
    ).toBe(1);
  });
});
