import type { Photo } from '@shared/api/generated/api-models';

/** A popular hotel as its card shows it (FE-DATA-03): the free rooms are already in words. */
export interface PopularHotelViewModel {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly stars: number;
  readonly photo: Photo | null;
  readonly roomsText: string;
  /** The hotel's page, as router commands. */
  readonly link: readonly string[];
}

/** One letter of the banner's heading and when it rises. */
export interface TitleLetter {
  readonly char: string;
  readonly delayMs: number;
}

/** A word of the banner's heading: its letters never break apart. */
export interface TitleWord {
  readonly letters: readonly TitleLetter[];
}
