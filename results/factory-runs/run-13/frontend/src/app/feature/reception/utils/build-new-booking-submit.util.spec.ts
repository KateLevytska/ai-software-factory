import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { buildNewBookingModel } from '../testing/build-new-booking-model';
import { buildNewBookingSubmit } from './build-new-booking-submit.util';

const [OFFER] = toRoomOffers(
  buildRoomPage([buildRoomOffer({ id: 'r-1', name: 'Стандарт 101' })]),
  PRODUCT_CONFIG.identity.locale
).items;

describe('buildNewBookingSubmit', () => {
  it('F-32 AC-1: the submit carries the request and the name of the chosen room @BKG-DESK-001', () => {
    const submit = buildNewBookingSubmit(buildNewBookingModel(), OFFER);
    expect(submit?.roomName).toBe('Стандарт 101');
    expect(submit?.request.roomId).toBe('r-1');
  });

  it('F-32 AC-3: without the chosen room offered there is nothing to hand over', () => {
    expect(buildNewBookingSubmit(buildNewBookingModel(), undefined)).toBeNull();
  });
});
