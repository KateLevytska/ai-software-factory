import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import type { StayRange } from '@shared/models/stay-range.model';
import { applySearchRules } from './search-rules.validator';

const TODAY = new Date(2026, 11, 2);
const { guestsMax } = PRODUCT_CONFIG.domain.stay;

function setUp(stay: StayRange | null, guests: number, failed: string[] = []) {
  return TestBed.runInInjectionContext(() => {
    const model = signal({ stay, guests });
    return form(model, path =>
      applySearchRules(path, { today: () => TODAY, failed: () => failed, applied: () => model() })
    );
  });
}

describe('search rules', () => {
  it('F-21 AC-5: a stay outside the window is refused at the dates with its reason @BKG-INV-003', () => {
    const far = { checkIn: '2028-01-10', checkOut: '2028-01-12' };
    const messages = setUp(far, 1)
      .stay()
      .errors()
      .map(error => error.message);
    expect(messages).toEqual([STAY_ERROR_TEXT[StayErrorKind.Limits]]);
    expect(setUp({ checkIn: '2026-12-10', checkOut: '2026-12-12' }, 1).stay().errors()).toEqual([]);
  });

  it('F-21 AC-5: the API’s refusal of the dates the field still holds shows the limits reason @BKG-INV-003', () => {
    const stay = { checkIn: '2026-12-10', checkOut: '2026-12-12' };
    expect(setUp(stay, 1, ['dates']).stay().errors()).toHaveLength(1);
  });

  it('F-21 AC-5: guests outside their range, or refused by the API, are refused at the field @BKG-INV-002', () => {
    expect(
      setUp(null, guestsMax + 1)
        .guests()
        .errors()[0]?.message
    ).toBe(COMMON_TEXT.guestsInvalid);
    expect(setUp(null, 0).guests().errors()).not.toHaveLength(0);
    expect(setUp(null, 2).guests().errors()).toHaveLength(0);
    expect(setUp(null, 2, ['guests']).guests().errors()).toHaveLength(1);
  });
});
