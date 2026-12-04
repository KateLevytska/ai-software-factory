import type { Photo } from '@shared/api/generated/api-models';
import type { RoomDetailsViewModel } from './room-details.model';

/** A room's offer as its card and its dialog show it (FE-DATA-03): everything a person reads is already words. */
export interface RoomOfferViewModel extends RoomDetailsViewModel {
  readonly id: string;
  /** The cover the card shows: the first of the room's photos. */
  readonly photo: Photo | null;
  readonly nightText: string;
  readonly stayText: string;
  readonly nightsText: string;
}

/** The free rooms of a search, cheapest first as the API orders them. */
export interface RoomListViewModel {
  readonly items: readonly RoomOfferViewModel[];
  readonly total: number;
}
