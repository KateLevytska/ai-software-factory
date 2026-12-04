import type { RoomCategory } from '@shared/api/generated/api-models';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import type { StayRange } from '@shared/models/stay-range.model';

/** What the rooms' search asks, as the page's URL holds it (BKG-RES-001). */
export interface RoomSearchCriteria {
  readonly stay: StayRange | null;
  readonly guests: number;
  /** The bucket the guest chose; from `plusFrom` on it means «so many and more»; none: every unit (BKG-RES-001: optional). */
  readonly rooms: number | null;
  readonly category: RoomCategory | null;
}

/** What the search's fields hold until «Знайти» is pressed; no category is the empty choice. */
export interface RoomSearchFormModel {
  readonly stay: StayRange | null;
  readonly guests: number;
  /** The stepper's value: `HOTEL_CONFIG.roomsNotChosen` is «not chosen». */
  readonly rooms: number;
  readonly category: string | null;
}

/** The URL's values as they come, before they are read. */
export type RawRoomQuery = Readonly<Record<string, string | undefined>>;

/** The counts of rooms the search offers, from `domain.stay.roomsBuckets`. */
export interface RoomsLimits {
  readonly min: number;
  readonly max: number;
  /** The count that means «and more» (the bucket written with a plus); none when no bucket is. */
  readonly plusFrom: number | undefined;
}

/** The room a person opened and the stay it was found for: what a booking sends and the dialog shows. */
export interface RoomSelection {
  readonly room: RoomOfferViewModel;
  readonly stay: StayRange;
  readonly guests: number;
}
