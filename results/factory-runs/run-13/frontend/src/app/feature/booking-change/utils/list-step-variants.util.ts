import { countOpenSteps } from '@shared/utils/count-open-steps.util';
import { StepVariant } from '@shared/models/step-variant.enum';

/**
 * How each step shows (UC-9, UC-17): open when it is the first one not done yet — the steps open in
 * turn — or the one the person reopened with «Змінити» (its index); done when it holds its value;
 * closed while a step before it is not done. Indexed like `done`.
 */
export function listStepVariants(done: readonly boolean[], reopened: number | null): StepVariant[] {
  const firstOpen = done.every(Boolean) ? -1 : countOpenSteps(done) - 1;
  return done.map((isDone, index) => {
    if (index === reopened || index === firstOpen) return StepVariant.Open;
    return isDone ? StepVariant.Done : StepVariant.Closed;
  });
}
