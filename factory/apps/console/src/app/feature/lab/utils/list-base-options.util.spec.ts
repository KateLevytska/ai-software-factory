import { describe, it, expect } from 'vitest';
import { LabBase } from '@contracts';
import type { LabExperimentView } from '@contracts';
import { listBaseOptions } from './list-base-options.util';

const buildExperiment = (id: string, branch: string | null): LabExperimentView =>
  ({ id, branch, task: { title: `Page ${id}` } }) as LabExperimentView;

describe('listBaseOptions', () => {
  it('offers the skeleton first, experiments with a branch newest first, main last', () => {
    const options = listBaseOptions([
      buildExperiment('LAB-01', 'task/lab-01'),
      buildExperiment('LAB-02', null),
      buildExperiment('LAB-03', 'task/lab-03'),
    ]);
    expect(options.map(option => option.value)).toEqual([
      LabBase.Skeleton,
      'experiment:LAB-03',
      'experiment:LAB-01',
      LabBase.Main,
    ]);
    expect(options[1]?.label).toBe('Experiment LAB-03 · Page LAB-03');
  });
});
