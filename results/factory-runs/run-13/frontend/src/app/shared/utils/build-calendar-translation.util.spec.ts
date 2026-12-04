import { describe, it, expect } from 'vitest';
import { buildCalendarTranslation } from './build-calendar-translation.util';

describe('buildCalendarTranslation', () => {
  const translation = buildCalendarTranslation('uk');

  it('F-04 AC-3: names the weekdays from Sunday in the locale, Monday first in the week', () => {
    expect(translation.dayNamesMin?.[0]).toBe('Нд');
    expect(translation.dayNamesMin?.[1]).toBe('Пн');
    expect(translation.firstDayOfWeek).toBe(1);
  });

  it('F-04 AC-3: names the twelve months standing alone', () => {
    expect(translation.monthNames).toHaveLength(12);
    expect(translation.monthNames?.[11]).toBe('Грудень');
  });
});
