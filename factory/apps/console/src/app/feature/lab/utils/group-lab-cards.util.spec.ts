import { describe, it, expect } from 'vitest';
import { AgentRole, TaskState } from '@contracts';
import { buildTask } from '../../../testing/factory-builders';
import type { LabExperimentCard } from '../models/lab.model';
import { groupLabCards } from './group-lab-cards.util';

const buildCard = (id: string, sourceTaskId: string | null): LabExperimentCard => ({
  id,
  title: id,
  sourceTaskId,
  branch: null,
  running: false,
  rows: [],
  total: { time: '0 s', turns: 0, cost: '$0.000' },
  agents: [],
  hasVerification: false,
  testMode: false,
  base: '',
  draft: null,
});

describe('groupLabCards', () => {
  const tasks = [
    { ...buildTask('F-04', AgentRole.FrontendAgent, TaskState.Done), title: 'Offers' },
  ];
  const groups = groupLabCards(
    [buildCard('LAB-01', null), buildCard('LAB-02', 'F-04'), buildCard('LAB-03', 'F-04')],
    tasks
  );

  it('puts the experiments on one backlog task together, newest first', () => {
    expect(groups[0]?.title).toBe('F-04 · Offers');
    expect(groups[0]?.cards.map(card => card.id)).toEqual(['LAB-03', 'LAB-02']);
  });

  it('puts the tasks written in the lab last', () => {
    expect(groups.map(group => group.key)).toEqual(['F-04', 'own']);
  });
});
