/** The room search of a hotel's page as its URL keeps it (BKG-RES-001). */
export interface RoomQuery {
  readonly checkIn?: string;
  readonly checkOut?: string;
  readonly guests: number;
  /** 1, 2 or 3 meaning "3 and more" (`domain.stay.roomsBuckets`). */
  readonly rooms?: string;
  readonly category?: string;
}
