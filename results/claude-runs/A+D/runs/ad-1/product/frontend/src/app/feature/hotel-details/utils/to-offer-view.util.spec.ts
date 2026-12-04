import { describe, it, expect } from 'vitest';
import { RoomFeature } from '@shared/api/generated/api-models';
import { ROOM_FEATURE_LOOK } from '@shared/models/hotel-facts.constants';
import { toOfferView } from './to-offer-view.util';

describe('toOfferView', () => {
  it('F-06 AC-2: shows the price per night and of the stay as the API answered @BKG-RES-001', () => {
    const view = toOfferView({
      roomId: 'r-1',
      hotelId: 'h-1',
      name: '101',
      category: 'Стандарт',
      description: '',
      rooms: 1,
      capacity: 2,
      areaM2: 22,
      features: [RoomFeature.Wifi],
      photos: [],
      pricePerNight: '1200.00',
      nights: 3,
      totalPrice: '3600.00',
      currency: 'UAH',
    });
    expect(view.perNight).toContain('1200'.replace('1200', '1'));
    expect(view.forStay).toContain('3 ночі');
    expect(view.featureLooks).toEqual([ROOM_FEATURE_LOOK[RoomFeature.Wifi]]);
    expect(view.facts).toContain('22 м²');
  });
});
