import { describe, it, expect } from 'vitest';
import { DestinationKind } from '@shared/api/generated/api-models';
import { HOTELS_TEXT } from '../models/hotels.constants';
import { toDestinationOptions } from './to-destination-options.util';

describe('toDestinationOptions', () => {
  it('F-19 AC-2: lists a city by its name and a hotel by its name and city, each under its heading @BKG-RES-002', () => {
    const options = toDestinationOptions({
      items: [
        { kind: DestinationKind.City, name: 'Львів', city: 'Львів' },
        { kind: DestinationKind.Hotel, name: 'City Garden', city: 'Львів', hotelId: 'h-2' },
      ],
      total: 2,
      page: 0,
      size: 100,
    });
    expect(options).toEqual([
      { value: 'CITY:Львів', label: 'Львів', group: HOTELS_TEXT.cities },
      { value: 'HOTEL:h-2', label: 'City Garden, Львів', group: HOTELS_TEXT.hotels },
    ]);
  });
});
