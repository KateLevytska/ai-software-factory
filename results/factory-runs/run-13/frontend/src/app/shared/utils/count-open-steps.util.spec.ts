import { describe, it, expect } from 'vitest';
import { countOpenSteps } from './count-open-steps.util';

describe('countOpenSteps', () => {
  it('opens only the first step of an empty form', () => {
    expect(countOpenSteps([false, false, false, false])).toBe(1);
  });

  it('opens the steps up to the first one not done', () => {
    expect(countOpenSteps([true, true, false, false])).toBe(3);
  });

  it('opens every step once each is done', () => {
    expect(countOpenSteps([true, true, true, true])).toBe(4);
  });

  it('keeps a later step closed while an earlier one is undone again', () => {
    expect(countOpenSteps([true, false, true, true])).toBe(2);
  });
});
