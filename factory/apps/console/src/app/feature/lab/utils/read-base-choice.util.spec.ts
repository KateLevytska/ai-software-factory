import { describe, it, expect } from 'vitest';
import { LabBase } from '@contracts';
import { readBaseChoice } from './read-base-choice.util';

describe('readBaseChoice', () => {
  it('reads the skeleton, main and an experiment', () => {
    expect(readBaseChoice(LabBase.Skeleton)).toEqual({ kind: LabBase.Skeleton });
    expect(readBaseChoice(LabBase.Main)).toEqual({ kind: LabBase.Main });
    expect(readBaseChoice('experiment:LAB-02')).toEqual({
      kind: LabBase.Experiment,
      experimentId: 'LAB-02',
    });
  });

  it('falls back to the skeleton for an unknown value', () => {
    expect(readBaseChoice('anything')).toEqual({ kind: LabBase.Skeleton });
  });
});
