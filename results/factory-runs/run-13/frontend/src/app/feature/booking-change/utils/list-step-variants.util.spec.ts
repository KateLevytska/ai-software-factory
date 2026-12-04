import { describe, it, expect } from 'vitest';
import { StepVariant } from '@shared/models/step-variant.enum';

import { listStepVariants } from './list-step-variants.util';

const { Open, Done, Closed } = StepVariant;

describe('listStepVariants', () => {
  it('F-26 AC-2: a filled form shows every step done', () => {
    expect(listStepVariants([true, true, true, true], null)).toEqual([Done, Done, Done, Done]);
  });

  it('F-26 AC-2: opens the steps in turn: the first not done is open, the ones after it wait', () => {
    expect(listStepVariants([true, false, false, false], null)).toEqual([
      Done,
      Open,
      Closed,
      Closed,
    ]);
  });

  it('F-26 AC-2: a reopened step is open, the others keep their state', () => {
    expect(listStepVariants([true, true, true, true], 1)).toEqual([Done, Open, Done, Done]);
  });
});
