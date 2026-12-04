import type { Photo } from '@shared/api/generated/api-models';

/** A room as its card and its dialog show it (`ht-room-details`): everything a person reads is already words. */
export interface RoomDetailsViewModel {
  readonly name: string;
  readonly categoryText: string;
  /** «1 кімната · 2 гості · 22 м²». */
  readonly factsText: string;
  /** The room's short description; empty when it has none. */
  readonly description: string;
  readonly features: readonly string[];
  /** Every photo of the room, in order; none shows the default picture. */
  readonly photos: readonly Photo[];
}
