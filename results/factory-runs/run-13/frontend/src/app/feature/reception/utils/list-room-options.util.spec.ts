import { describe, it, expect } from 'vitest';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { listRoomOptions } from './list-room-options.util';

describe('listRoomOptions', () => {
  it("F-32 AC-3: lists the rooms the API answered, each with its price per night, in the API's order", () => {
    const { items } = toRoomOffers(
      buildRoomPage([
        buildRoomOffer({ id: 'r-2', name: 'Стандарт 102' }),
        buildRoomOffer({ id: 'r-1', name: 'Стандарт 101' }),
      ]),
      PRODUCT_CONFIG.identity.locale
    );
    const options = listRoomOptions(items);
    expect(options.map(option => option.value)).toEqual(['r-2', 'r-1']);
    expect(options[0]?.label).toContain('Стандарт 102');
    expect(options[0]?.label).toContain(items[0]!.nightText);
    expect(options[0]?.label).toContain('за ніч');
  });
});
