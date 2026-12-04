import { describe, it, expect } from 'vitest';
import { buildRun, buildTask } from '../../../../testing/factory-builders';
import { AgentBoardService } from './agent-board-service';
import { AgentRole, TaskState, RunStatus } from '@contracts';
import { BOARD_DONE_SHOWN } from '@shared/config/console.config';

describe('AgentBoardService', () => {
  const board = new AgentBoardService();
  const tasks = [
    buildTask('B-01', AgentRole.BackendAgent, TaskState.Done),
    buildTask('F-01', AgentRole.FrontendAgent, TaskState.Review),
    buildTask('F-02', AgentRole.FrontendAgent, TaskState.Open),
  ];
  const runs = [
    buildRun({
      id: 'R-F-01-1-review',
      taskId: 'F-01',
      role: AgentRole.FrontendReviewer,
      status: RunStatus.Running,
    }),
  ];

  it("an agent's tasks are those it owns or has run on", () => {
    expect(
      board.filterByAgent(tasks, runs, AgentRole.FrontendReviewer).map(task => task.id)
    ).toEqual(['F-01']);
    expect(board.filterByAgent(tasks, runs, null)).toHaveLength(3);
  });

  it('a state without cards cannot be chosen unless it is chosen already', () => {
    const chips = board.buildStateChips(tasks, [TaskState.Failed]);
    expect(chips.find(chip => chip.state === TaskState.Done)).toMatchObject({
      count: 1,
      disabled: false,
    });
    expect(chips.find(chip => chip.state === TaskState.Failed)).toMatchObject({
      count: 0,
      selected: true,
      disabled: false,
    });
    expect(chips.find(chip => chip.state === TaskState.Blocked)).toMatchObject({
      count: 0,
      disabled: true,
    });
  });

  it('puts the cards the filter lets through into their columns', () => {
    const columns = board.buildColumns(
      { tasks, runs, project: { running: true }, now: 0 },
      { agent: AgentRole.FrontendAgent, states: [], query: 'F-02' }
    );
    const cards = columns.flatMap(column => column.cards);
    expect(cards.map(card => card.id)).toEqual(['F-02']);
  });

  it('Done shows the tasks finished last; the rest are counted for the archive', () => {
    const done = Array.from({ length: BOARD_DONE_SHOWN + 2 }, (_, index) => ({
      ...buildTask(`B-${index + 10}`, AgentRole.BackendAgent, TaskState.Done),
      updatedAt: `2026-11-${10 + index}T10:00:00.000Z`,
    }));
    const columns = board.buildColumns(
      { tasks: done, runs: [], project: { running: true }, now: 0 },
      { agent: null, states: [], query: '' }
    );
    const column = columns.find(entry => entry.id === 'done');
    expect(column?.cards.map(card => card.id)).toEqual(['B-16', 'B-15', 'B-14', 'B-13', 'B-12']);
    expect(column?.archived).toBe(2);
  });
});
