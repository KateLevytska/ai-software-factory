import type { PopularHotel, PopularHotelList } from '@shared/api/generated/api-models';

/** A popular hotel as the API gives it, for the specs of the home page; every value can be overridden. */
export function buildPopularHotel(overrides: Partial<PopularHotel> = {}): PopularHotel {
  return {
    id: 'h-1',
    name: 'Forest Lodge',
    city: 'Яремче',
    stars: 4,
    freeRoomsTonight: 5,
    ...overrides,
  };
}

/** The API's answer for the popular hotels. */
export function buildPopularHotelList(items: PopularHotel[]): PopularHotelList {
  return { items };
}
