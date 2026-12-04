import { LabBase } from '@contracts';
import type { LabExperimentView } from '@contracts';
import { BASE_TEXT, EXPERIMENT_BASE_PREFIX } from '../models/lab.constants';
import type { LabBaseOption } from '../models/lab.model';

/**
 * Where a task written in the lab can start its code: the skeleton first, then the branch of each
 * experiment that has one (newest first), then the run's main.
 */
export function listBaseOptions(experiments: readonly LabExperimentView[]): LabBaseOption[] {
  const branched = experiments
    .filter(experiment => experiment.branch)
    .map(experiment => ({
      value: `${EXPERIMENT_BASE_PREFIX}${experiment.id}`,
      label: `${BASE_TEXT[LabBase.Experiment]} ${experiment.id} · ${experiment.task.title}`,
    }))
    .reverse();
  return [
    { value: LabBase.Skeleton, label: BASE_TEXT[LabBase.Skeleton] },
    ...branched,
    { value: LabBase.Main, label: BASE_TEXT[LabBase.Main] },
  ];
}
