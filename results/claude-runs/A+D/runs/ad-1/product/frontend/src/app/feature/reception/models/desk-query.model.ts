/** The list's question as the API takes it: only the filters that are set. */
export type DeskListQuery = Readonly<Record<string, string | number | readonly string[]>>;

/** A stay and a party the free rooms are read for. */
export interface DeskStayQuery {
  readonly checkIn: string;
  readonly checkOut: string;
  readonly guests: number;
}

/** The free rooms of a hotel for a new booking. */
export interface DeskRoomsQuery extends DeskStayQuery {
  readonly hotelId: string;
}

/** The free rooms of a booking's own hotel for its change. */
export interface DeskChangeQuery extends DeskStayQuery {
  readonly bookingId: string;
}
