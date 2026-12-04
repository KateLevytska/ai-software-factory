import { describe, it, expect } from 'vitest';
import { DestinationKind } from '@shared/api/generated/api-models';
import { buildDestinationValue } from './build-destination-value.util';
import { readDestinationValue } from './read-destination-value.util';

describe('readDestinationValue', () => {
  it("F-19 AC-2: a city or a hotel goes into a value and comes back out of it, whatever the city's name holds", () => {
    const city = buildDestinationValue(DestinationKind.City, 'Івано-Франківськ: центр');
    expect(readDestinationValue(city)).toEqual({ city: 'Івано-Франківськ: центр', hotelId: null });
    expect(readDestinationValue(buildDestinationValue(DestinationKind.Hotel, 'h-2'))).toEqual({
      city: null,
      hotelId: 'h-2',
    });
  });

  it('F-19 AC-2: reads no destination while nothing is chosen', () => {
    expect(readDestinationValue(null)).toEqual({ city: null, hotelId: null });
  });
});
