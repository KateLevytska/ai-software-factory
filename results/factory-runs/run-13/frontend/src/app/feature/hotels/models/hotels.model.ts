import type { Amenity, HotelSort, Photo } from '@shared/api/generated/api-models';
import type { ScoreText } from '@shared/models/score-text.model';
import type { StayRange } from '@shared/models/stay-range.model';

/** What the search asks, as the page's URL holds it (BKG-RES-002): every part is optional. */
export interface HotelSearchCriteria {
  readonly city: string | null;
  readonly hotelId: string | null;
  readonly stay: StayRange | null;
  readonly guests: number;
  readonly priceFrom: number | null;
  readonly priceTo: number | null;
  readonly amenities: readonly Amenity[];
  readonly sort: HotelSort;
  /** Counted from 1, as the pager shows it; the API counts from 0. */
  readonly page: number;
}

/** What the search panel's fields hold until «Знайти» is pressed. */
export interface SearchFormModel {
  readonly destination: string | null;
  readonly stay: StayRange | null;
  readonly guests: number;
}

/** The URL's values as they come, before they are read: text, or several texts for a repeated one. */
export type RawSearchQuery = Readonly<Record<string, string | readonly string[] | undefined>>;

/** A hotel as its card shows it, mapped from the API's card in the service (FE-DATA-03). */
export interface HotelCardViewModel {
  readonly id: string;
  readonly name: string;
  readonly photo: Photo | null;
  readonly stars: number;
  readonly city: string;
  readonly country: string;
  readonly amenities: readonly Amenity[];
  readonly priceText: string;
  readonly score: ScoreText | null;
  readonly link: readonly string[];
}

/** One page of the found hotels. */
export interface HotelListViewModel {
  readonly items: readonly HotelCardViewModel[];
  readonly total: number;
  readonly pageCount: number;
}
