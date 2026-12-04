import type { Photo } from '@shared/api/generated/api-models';

/** One room of the admin's list as a row shows it; mapped from the API's room in the service (FE-DATA-03). */
export interface AdminRoomRowViewModel {
  readonly id: string;
  readonly name: string;
  /** The category in words: «Люкс». */
  readonly category: string;
  /** «2 гості». */
  readonly guestsText: string;
  /** «25 м²». */
  readonly areaText: string;
  /** The price per night by the shared formatter: «2 200 ₴ за ніч». */
  readonly priceText: string;
  /** The room's cover, the first of its photos; none shows the default picture. */
  readonly photo: Photo | null;
  /** The router commands of the room's form. */
  readonly editLink: readonly string[];
}

/** The hotel's rooms with the count of them. */
export interface AdminRoomListViewModel {
  readonly items: readonly AdminRoomRowViewModel[];
  readonly total: number;
}
