import { DestinationKind } from '@shared/api/generated/api-models';
import type { HotelSearchCriteria } from '../models/hotels.model';
import { buildDestinationValue } from './build-destination-value.util';

/** The city or the hotel a chosen destination stands for; none while nothing is chosen. */
export function readDestinationValue(
  value: string | null
): Pick<HotelSearchCriteria, 'city' | 'hotelId'> {
  const city = value?.startsWith(buildDestinationValue(DestinationKind.City, ''));
  const hotel = value?.startsWith(buildDestinationValue(DestinationKind.Hotel, ''));
  const key = value?.slice(value.indexOf(':') + 1) ?? null;
  return { city: city ? key : null, hotelId: hotel ? key : null };
}
