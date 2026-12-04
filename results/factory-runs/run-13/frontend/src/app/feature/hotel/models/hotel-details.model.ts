import type { Amenity, GeoPoint, Photo, RoomCategory } from '@shared/api/generated/api-models';
import type { ScoreText } from '@shared/models/score-text.model';

/** A hotel's page as the UI uses it; mapped from the API's details in the service (FE-DATA-03). */
export interface HotelDetailsViewModel {
  readonly id: string;
  readonly name: string;
  readonly stars: number;
  readonly timeZone: string;
  /** The hotel's check-in time, HH:MM, in its own time zone. */
  readonly checkInTime: string;
  readonly city: string;
  readonly country: string;
  readonly description: string;
  readonly amenities: readonly Amenity[];
  readonly photos: readonly Photo[];
  readonly mapLink: string;
  readonly location: GeoPoint;
  readonly score: ScoreText | null;
  /** The categories of the hotel's own rooms, as the choice lists them. */
  readonly categories: readonly RoomCategory[];
}
