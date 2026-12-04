import type { Photo } from '@shared/api/generated/api-models';

/** One hotel of the admin's list as a row shows it; mapped from the API's row in the service (FE-DATA-03). */
export interface AdminHotelRowViewModel {
  readonly id: string;
  readonly name: string;
  /** «Яремче, Україна». */
  readonly place: string;
  /** «4 зірки». */
  readonly starsText: string;
  /** «12 номерів». */
  readonly roomsText: string;
  readonly photo: Photo | null;
  /** The router commands of the hotel's form and of its rooms. */
  readonly editLink: readonly string[];
  readonly roomsLink: readonly string[];
}

/** A page of the admin's hotels with the count of all of them and of the pages. */
export interface AdminHotelListViewModel {
  readonly items: readonly AdminHotelRowViewModel[];
  readonly total: number;
  readonly pageCount: number;
}
