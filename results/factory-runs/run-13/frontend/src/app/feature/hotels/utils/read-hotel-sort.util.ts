import { HotelSort } from '@shared/api/generated/api-models';

/** The sort named by `value`; the default (popularity) when it names none of the closed list. */
export function readHotelSort(value: string | null | undefined): HotelSort {
  return Object.values(HotelSort).find(sort => sort === value) ?? HotelSort.PopularityDesc;
}
