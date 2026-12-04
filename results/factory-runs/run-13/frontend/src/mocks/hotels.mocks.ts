import { HttpStatusCode } from '@angular/common/http';
import type { PopularHotel, PopularHotelList } from '@shared/api/generated/api-models';
import type { MockRecord } from './mock-response.model';

const SAMPLE_PHOTO_PATH = '/samples/cards/card-';
const CITY_GARDEN_PHOTO = 2;
const PEARL_PHOTO = 3;

/** A mocked photo: the product's sample picture in the three widths of the contract. */
function buildPhoto(number: number): PopularHotel['photo'] {
  const path = `${SAMPLE_PHOTO_PATH}${number}.webp`;
  return { id: `sample-${number}`, small: path, medium: path, large: path };
}

/** The example of `GET /hotels/popular`: four hotels, the last one with nothing free tonight and no photo. */
const POPULAR_HOTELS: PopularHotelList = {
  items: [
    {
      id: 'h-1',
      name: 'Forest Lodge',
      city: 'Яремче',
      stars: 4,
      photo: buildPhoto(1),
      freeRoomsTonight: 5,
    },
    {
      id: 'h-2',
      name: 'City Garden',
      city: 'Львів',
      stars: 4,
      photo: buildPhoto(CITY_GARDEN_PHOTO),
      freeRoomsTonight: 1,
    },
    {
      id: 'h-3',
      name: 'Black Sea Pearl',
      city: 'Одеса',
      stars: 5,
      photo: buildPhoto(PEARL_PHOTO),
      freeRoomsTonight: 3,
    },
    { id: 'h-4', name: 'Hotel Carpathia', city: 'Коломия', stars: 3, freeRoomsTonight: 0 },
  ],
};

/** The mocks of the hotels area: the popular hotels of the home page (B-13). */
export const HotelsMocks: MockRecord = {
  'GET /hotels/popular': () => ({ status: HttpStatusCode.Ok, body: POPULAR_HOTELS }),
};
