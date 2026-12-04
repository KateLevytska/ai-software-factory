import { describe, it, expect } from 'vitest';
import { buildHotelFormOptions } from './build-hotel-form-options.util';

describe('buildHotelFormOptions', () => {
  it('F-34 AC-1 @BKG-RES-001 @BKG-INV-004: lists the countries by name, the stars in words, the zones the server accepts and every amenity', () => {
    const options = buildHotelFormOptions('uk-UA', { country: null, timeZone: null });

    expect(options.countries.map(option => option.value)).toContain('Україна');
    expect(options.stars.map(option => option.label)).toEqual([
      '1 зірка',
      '2 зірки',
      '3 зірки',
      '4 зірки',
      '5 зірок',
    ]);
    expect(options.timeZones.map(option => option.value)).toEqual(
      Intl.supportedValuesOf('timeZone')
    );
    expect(options.amenities).toHaveLength(9);
  });

  it('F-34 AC-1 @BKG-INV-004: keeps the hotel’s own country and time zone in the lists when they are not among the offered', () => {
    const options = buildHotelFormOptions('uk-UA', { country: 'Атлантида', timeZone: 'Mars/Base' });

    expect(options.countries.map(option => option.value)).toContain('Атлантида');
    expect(options.timeZones.map(option => option.value)).toContain('Mars/Base');
  });
});
