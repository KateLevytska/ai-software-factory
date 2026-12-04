import { describe, it, expect } from 'vitest';
import { toStaffHotelOptions } from './to-staff-hotel-options.util';

describe('toStaffHotelOptions', () => {
  it('F-36 AC-2: offers each hotel by its name and holds its id', () => {
    const page = {
      items: [
        {
          id: 'h-1',
          name: 'Forest Lodge',
          city: 'Яремче',
          country: 'Україна',
          stars: 4,
          roomsCount: 2,
        },
      ],
      total: 1,
      page: 0,
      size: 100,
    };
    expect(toStaffHotelOptions(page)).toEqual([{ value: 'h-1', label: 'Forest Lodge' }]);
  });
});
