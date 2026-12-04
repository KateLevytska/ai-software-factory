import { formatDateRange, guestsLabel, money, nightsLabel, perNight, plural, toIsoDate, fromIsoDate, addDays, daysBetween } from './format';

describe('formats of the product', () => {
  it('shows numbers with their unit in words, in the Ukrainian plural forms', () => {
    expect(guestsLabel(1)).toBe('1 гість');
    expect(guestsLabel(2)).toBe('2 гості');
    expect(guestsLabel(5)).toBe('5 гостей');
    expect(guestsLabel(21)).toBe('21 гість');
    expect(nightsLabel(3)).toBe('3 ночі');
    expect(nightsLabel(11)).toBe('11 ночей');
    expect(plural(22, ['номер', 'номери', 'номерів'])).toBe('22 номери');
  });

  it('shows prices in hryvnias with grouped thousands', () => {
    expect(money(2200).replace(/\s/g, ' ')).toBe('2 200 ₴');
    expect(perNight(2200).replace(/\s/g, ' ')).toBe('2 200 ₴ за ніч');
  });

  it('works with calendar dates without time-zone shifts', () => {
    expect(toIsoDate(fromIsoDate('2026-03-29'))).toBe('2026-03-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(formatDateRange('2026-12-22', '2026-12-25')).toContain('2026');
  });
});
