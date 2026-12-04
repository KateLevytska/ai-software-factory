import { describe, it, expect } from 'vitest';
import { encodeDestination } from './encode-destination.util';
import { decodeDestination } from './decode-destination.util';

describe('decodeDestination', () => {
  it('names a city or a hotel in one value and back', () => {
    expect(encodeDestination({ city: 'Київ' })).toBe('city:Київ');
    expect(encodeDestination({ hotelId: 'h-1', city: 'Київ' })).toBe('hotel:h-1');
    expect(encodeDestination({})).toBe('');
    expect(decodeDestination('city:Київ')).toEqual({ city: 'Київ' });
    expect(decodeDestination('hotel:h-1')).toEqual({ hotelId: 'h-1' });
    expect(decodeDestination('')).toEqual({});
  });
});
