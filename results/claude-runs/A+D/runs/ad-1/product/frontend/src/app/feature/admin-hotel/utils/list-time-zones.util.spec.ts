import { describe, it, expect } from 'vitest';
import { listTimeZones } from './list-time-zones.util';

describe('listTimeZones', () => {
  it('F-09 AC-2: offers the known zones and keeps the record’s own one @BKG-RES-003', () => {
    expect(listTimeZones(['Europe/Kyiv', 'UTC'], 'Europe/Kyiv')).toEqual(['Europe/Kyiv', 'UTC']);
    expect(listTimeZones(['Europe/Kyiv'], 'Europe/Kiev')).toEqual(['Europe/Kiev', 'Europe/Kyiv']);
    expect(listTimeZones(['UTC'], '')).toEqual(['UTC']);
  });
});
