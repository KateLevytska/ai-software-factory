import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayErrorKind } from '../models/stay-error-kind.enum';
import { toIsoDate } from './to-iso-date.util';
import { validateStay } from './validate-stay.util';

const TODAY = new Date(2026, 11, 2, 23, 30);
const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;

function findDay(days: number): string {
  return toIsoDate(new Date(2026, 11, 2 + days));
}

describe('validateStay', () => {
  it('F-19 AC-4: accepts no stay, today and the last day of the window @BKG-INV-003', () => {
    expect(validateStay(null, TODAY)).toBeNull();
    expect(validateStay({ checkIn: findDay(0), checkOut: findDay(1) }, TODAY)).toBeNull();
    expect(
      validateStay({ checkIn: findDay(windowDays), checkOut: findDay(windowDays + 1) }, TODAY)
    ).toBeNull();
  });

  it('F-19 AC-4: refuses a check-in past the window by one day @BKG-INV-003', () => {
    expect(
      validateStay({ checkIn: findDay(windowDays + 1), checkOut: findDay(windowDays + 2) }, TODAY)
    ).toBe(StayErrorKind.Limits);
  });

  it('F-19 AC-4: refuses a stay of one night more than the longest, accepts the longest @BKG-INV-003', () => {
    expect(
      validateStay({ checkIn: findDay(1), checkOut: findDay(1 + maxNights) }, TODAY)
    ).toBeNull();
    expect(validateStay({ checkIn: findDay(1), checkOut: findDay(2 + maxNights) }, TODAY)).toBe(
      StayErrorKind.Limits
    );
  });

  it('F-19 AC-4: refuses a check-in before today, and a check-out that is not later @BKG-INV-003', () => {
    expect(validateStay({ checkIn: findDay(-1), checkOut: findDay(1) }, TODAY)).toBe(
      StayErrorKind.Past
    );
    expect(validateStay({ checkIn: findDay(3), checkOut: findDay(3) }, TODAY)).toBe(
      StayErrorKind.Order
    );
    expect(validateStay({ checkIn: findDay(3), checkOut: findDay(2) }, TODAY)).toBe(
      StayErrorKind.Order
    );
  });

  it('F-19 AC-4: counts today by the local date, not by the hour @BKG-INV-004', () => {
    const late = new Date(2026, 11, 2, 23, 59);
    expect(validateStay({ checkIn: '2026-12-02', checkOut: '2026-12-03' }, late)).toBeNull();
  });
});
