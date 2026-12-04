import { ListView } from '@shared/models/list-view.enum';
import { NewBookingNotice } from '../models/new-booking-notice.enum';

/** What the notice of the dialog is about. */
export interface NewBookingNoticeFacts {
  /** The name of the room taken meanwhile, once a creation was refused for it. */
  readonly takenRoom: string | null;
  /** A refusal that has no field of its own. */
  readonly failure: string | null;
  /** What the free rooms show; none while they were not asked. */
  readonly roomsView: ListView | null;
}

/** The one notice the dialog shows: a room taken first, then a failed creation, then the rooms (none free, not loaded). */
export function findNewBookingNotice(facts: NewBookingNoticeFacts): NewBookingNotice | null {
  if (facts.takenRoom !== null) return NewBookingNotice.RoomTaken;
  if (facts.failure !== null) return NewBookingNotice.Failed;
  if (facts.roomsView === ListView.Empty) return NewBookingNotice.NoRooms;
  if (facts.roomsView === ListView.Error) return NewBookingNotice.RoomsFailed;
  return null;
}
