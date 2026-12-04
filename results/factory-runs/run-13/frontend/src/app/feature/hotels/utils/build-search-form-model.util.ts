import { DestinationKind } from '@shared/api/generated/api-models';
import type { HotelSearchCriteria, SearchFormModel } from '../models/hotels.model';
import { buildDestinationValue } from './build-destination-value.util';

function findDestination(criteria: HotelSearchCriteria): string | null {
  if (criteria.hotelId) return buildDestinationValue(DestinationKind.Hotel, criteria.hotelId);
  return criteria.city ? buildDestinationValue(DestinationKind.City, criteria.city) : null;
}

/** What the search panel's fields hold for a search: the destination as the choice's value. */
export function buildSearchFormModel(criteria: HotelSearchCriteria): SearchFormModel {
  return { destination: findDestination(criteria), stay: criteria.stay, guests: criteria.guests };
}
