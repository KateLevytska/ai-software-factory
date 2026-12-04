import { describe, it, expect } from 'vitest';
import { BOARD_CARD_TEXT } from '@shared/models/board-card.constants';
import { buildRun, buildTask } from '../../testing/factory-builders';
import { buildBoardCard, type BoardCardContext } from './build-board-card.util';
import { AgentRole, PullRequestState, RunStatus, TaskState } from '@contracts';

const buildContext = (
  tasks = [buildTask('F-01', AgentRole.FrontendAgent, TaskState.Done)]
): BoardCardContext => ({
  tasks,
  runs: [],
  project: { running: true },
  now: Date.parse('2026-11-19T10:00:00Z'),
});

describe('boardCard', () => {
  it('shows the work time, not the clock since the first run, and names no owner', () => {
    const task = buildTask('F-01', AgentRole.FrontendAgent, TaskState.Done);
    const run = (id: string, startedAt: string, endedAt: string) => ({
      ...buildRun({
        id,
        taskId: 'F-01',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Succeeded,
      }),
      startedAt,
      endedAt,
    });
    const card = buildBoardCard(task, {
      ...buildContext([task]),
      runs: [
        run('R-F-01-1', '2026-11-18T10:00:00Z', '2026-11-18T10:15:00Z'),
        run('R-F-01-2', '2026-11-19T08:50:00Z', '2026-11-19T09:00:00Z'),
      ],
    });
    expect(card.elapsed).toBe('25 min');
    expect('owner' in card).toBe(false);
  });

  it('counts a run that still goes on until now, so the card ticks (run-9)', () => {
    const task = buildTask('F-01', AgentRole.FrontendAgent, TaskState.InProgress);
    const running = {
      ...buildRun({
        id: 'R-F-01-1',
        taskId: 'F-01',
        role: AgentRole.FrontendAgent,
        status: RunStatus.Running,
      }),
      startedAt: '2026-11-19T09:50:00Z',
    };
    const context = { ...buildContext([task]), runs: [running] };
    expect(buildBoardCard(task, context).elapsed).toBe('10 min');
    const later = { ...context, now: Date.parse('2026-11-19T10:05:00Z') };
    expect(buildBoardCard(task, later).elapsed).toBe('15 min');
  });

  it('shows no work time before the first run', () => {
    const task = buildTask('F-01', AgentRole.FrontendAgent, TaskState.Open);
    expect(buildBoardCard(task, buildContext([task])).elapsed).toBeNull();
  });

  it('names the pull request, or the branch when it has no number yet', () => {
    const task = {
      ...buildTask('F-01', AgentRole.FrontendAgent, TaskState.Review),
      pr: { branch: 'task/f-01', state: PullRequestState.Open },
    };
    expect(buildBoardCard(task, buildContext()).pullRequest).toEqual({
      label: `${BOARD_CARD_TEXT.branch} task/f-01 · open`,
      url: null,
    });
  });

  it('lists the started tasks that build on a done one, not those still in the backlog', () => {
    const done = buildTask('F-01', AgentRole.FrontendAgent, TaskState.Done);
    const tasks = [
      done,
      { ...buildTask('F-02', AgentRole.FrontendAgent, TaskState.Open), dependsOn: ['F-01'] },
      { ...buildTask('F-03', AgentRole.FrontendAgent, TaskState.Created), dependsOn: ['F-01'] },
    ];
    const card = buildBoardCard(done, buildContext(tasks));
    expect(card.dependants).toBe('F-02');
    expect(card.prioritizable).toBe(false);
  });

  it('offers the decisions the state allows, the comment first and secondary', () => {
    const card = buildBoardCard(
      buildTask('F-01', AgentRole.FrontendAgent, TaskState.Created),
      buildContext()
    );
    expect(card.prioritizable).toBe(true);
    expect(card.actions[0]).toEqual({
      kind: 'comment',
      label: BOARD_CARD_TEXT.actions.comment,
      secondary: true,
    });
  });
});
