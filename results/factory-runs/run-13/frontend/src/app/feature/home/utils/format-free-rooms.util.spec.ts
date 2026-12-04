import { describe, it, expect } from 'vitest';
import { formatFreeRooms } from './format-free-rooms.util';

describe('formatFreeRooms', () => {
  it.each([
    [1, '1 вільний номер сьогодні'],
    [3, '3 вільні номери сьогодні'],
    [5, '5 вільних номерів сьогодні'],
    [12, '12 вільних номерів сьогодні'],
    [21, '21 вільний номер сьогодні'],
    [0, 'Сьогодні вільних номерів немає'],
  ])('F-20 AC-2: says %i free rooms with the plural of the locale @BKG-HOME-001', (count, text) => {
    expect(formatFreeRooms(count, 'uk-UA')).toBe(text);
  });
});
