import { LabBase } from '@contracts';
import type { LabBaseChoice } from '@contracts';
import { EXPERIMENT_BASE_PREFIX } from '../models/lab.constants';

/** The base a select value names; the skeleton for anything else. */
export function readBaseChoice(value: string): LabBaseChoice {
  if (value.startsWith(EXPERIMENT_BASE_PREFIX))
    return { kind: LabBase.Experiment, experimentId: value.slice(EXPERIMENT_BASE_PREFIX.length) };
  return { kind: value === LabBase.Main ? LabBase.Main : LabBase.Skeleton };
}
