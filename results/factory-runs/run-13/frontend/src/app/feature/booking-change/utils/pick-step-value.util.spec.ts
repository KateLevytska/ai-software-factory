import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildBooking } from '@shared/testing/build-booking';
import { pickStepValue } from './pick-step-value.util';
import { toChangeStart } from '@shared/utils/to-change-start.util';

const START = toChangeStart(buildBooking(), true, PRODUCT_CONFIG.identity.locale);
const pick = pickStepValue(start => start.city, null);

describe('pickStepValue', () => {
  it('F-26 AC-2: starts with the booking’s own value', () => {
    expect(pick({ start: START, key: 'a' })).toBe('Яремче');
  });

  it('F-26 AC-2: keeps the person’s choice while the steps before it are as they were', () => {
    const previous = { source: { start: START, key: 'a' }, value: 'Львів' };
    expect(pick({ start: START, key: 'a' }, previous)).toBe('Львів');
  });

  it('F-26 AC-2: clears the choice once a step before it changed', () => {
    const previous = { source: { start: START, key: 'a' }, value: 'Львів' };
    expect(pick({ start: START, key: 'b' }, previous)).toBeNull();
  });

  it('F-26 AC-2: starts from the booking again when it is read again', () => {
    const again = { ...START };
    const previous = { source: { start: START, key: 'a' }, value: 'Львів' };
    expect(pick({ start: again, key: 'b' }, previous)).toBe('Яремче');
  });
});
