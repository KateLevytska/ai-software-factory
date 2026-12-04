import { describe, it, expect } from 'vitest';
import { DestinationKind } from '@shared/api/generated/api-models';
import { buildDestinationValue } from './build-destination-value.util';

describe('buildDestinationValue', () => {
  it('F-19 AC-2: gives a city and a hotel with the same key different values', () => {
    expect(buildDestinationValue(DestinationKind.City, 'Львів')).toBe('CITY:Львів');
    expect(buildDestinationValue(DestinationKind.Hotel, 'Львів')).toBe('HOTEL:Львів');
  });
});
