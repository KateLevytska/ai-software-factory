import { describe, it, expect } from 'vitest';
import { DestinationKind, type DestinationPage } from '@shared/api/generated/api-models';
import { toCityOptions } from './to-city-options.util';
import { toAvailableHotelOptions } from './to-available-hotel-options.util';

describe('the choices of the change form', () => {
  it('F-26 AC-2: offers the cities of the destinations, not the hotels', () => {
    const page: DestinationPage = {
      items: [
        { kind: DestinationKind.City, name: 'Львів', city: 'Львів' },
        { kind: DestinationKind.Hotel, name: 'Forest Lodge', city: 'Яремче', hotelId: 'h-1' },
      ],
      total: 2,
      page: 0,
      size: 100,
    };
    expect(toCityOptions(page)).toEqual([{ value: 'Львів', label: 'Львів' }]);
  });

  it('F-26 AC-2: offers the hotels the API lists by their id and name, in its order', () => {
    const page = {
      items: [
        { id: 'h-2', name: 'City Garden', city: 'Львів', timeZone: 'Europe/Kyiv' },
        { id: 'h-1', name: 'Forest Lodge', city: 'Львів', timeZone: 'Europe/Kyiv' },
      ],
      total: 2,
      page: 0,
      size: 100,
    };
    expect(toAvailableHotelOptions(page).map(option => option.value)).toEqual(['h-2', 'h-1']);
    expect(toAvailableHotelOptions(page)[0]?.label).toBe('City Garden');
  });
});
