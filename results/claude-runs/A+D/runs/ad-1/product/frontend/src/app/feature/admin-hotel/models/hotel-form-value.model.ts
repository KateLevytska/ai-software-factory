import { Amenity } from '@shared/api/generated/api-models';

/** The hotel form's values (BKG-RES-001): what the admin types and chooses, photos aside. */
export interface HotelFormValue {
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: Amenity[];
  timeZone: string;
  checkInTime: string;
  mapLink: string;
  receptionistIds: string[];
}
