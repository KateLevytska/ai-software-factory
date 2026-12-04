import { DestinationKind, type DestinationPage } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';
import { HOTELS_TEXT } from '../models/hotels.constants';
import { buildDestinationValue } from './build-destination-value.util';

/** The destinations as the choice lists them: the cities under «Міста», then the hotels under «Готелі» (BKG-RES-002). */
export function toDestinationOptions(page: DestinationPage): SelectOption[] {
  return page.items.map(destination =>
    destination.kind === DestinationKind.City
      ? {
          value: buildDestinationValue(destination.kind, destination.name),
          label: destination.name,
          group: HOTELS_TEXT.cities,
        }
      : {
          value: buildDestinationValue(destination.kind, destination.hotelId ?? destination.name),
          label: `${destination.name}, ${destination.city}`,
          group: HOTELS_TEXT.hotels,
        }
  );
}
