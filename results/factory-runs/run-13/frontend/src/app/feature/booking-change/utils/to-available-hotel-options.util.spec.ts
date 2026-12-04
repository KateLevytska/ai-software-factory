import { describe, it, expect } from 'vitest';
import { toAvailableHotelOptions } from './to-available-hotel-options.util';

describe('toAvailableHotelOptions', () => {
  it('F-26 AC-2: offers the hotels the API lists by id and name, in its order', () => {
    const options = toAvailableHotelOptions({
      items: [{ id: 'h-2', name: 'City Garden', city: 'Львів', timeZone: 'Europe/Kyiv' }],
      total: 1,
      page: 0,
      size: 100,
    });
    expect(options).toEqual([{ value: 'h-2', label: 'City Garden' }]);
  });
});
