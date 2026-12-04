import { describe, it, expect } from 'vitest';
import { EMPTY_HOTEL_FORM } from '../models/hotel-form.model';
import { toHotelSave } from './to-hotel-save.util';

describe('toHotelSave', () => {
  it('F-34 AC-3: sends the fields trimmed with the stars as a number and the photos in order, the first the cover', () => {
    const save = toHotelSave(
      {
        ...EMPTY_HOTEL_FORM,
        name: '  Forest Lodge ',
        city: 'Яремче',
        country: 'Україна',
        stars: '4',
        timeZone: 'Europe/Kyiv',
        mapLink: ' https://maps.app.goo.gl/x ',
        amenities: ['wifi'],
        receptionistIds: ['r-1'],
      },
      ['p-2', 'p-1']
    );

    expect(save).toMatchObject({
      name: 'Forest Lodge',
      stars: 4,
      timeZone: 'Europe/Kyiv',
      checkInTime: '14:00',
      mapLink: 'https://maps.app.goo.gl/x',
      amenities: ['wifi'],
      receptionistIds: ['r-1'],
      photoIds: ['p-2', 'p-1'],
    });
  });
});
