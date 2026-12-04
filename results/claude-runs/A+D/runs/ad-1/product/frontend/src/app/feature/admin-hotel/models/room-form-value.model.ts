import { RoomFeature } from '@shared/api/generated/api-models';

/** The room form's values (BKG-RES-001), photos aside. */
export interface RoomFormValue {
  name: string;
  category: string;
  rooms: number;
  capacity: number;
  size: number;
  features: RoomFeature[];
  description: string;
  price: number | null;
}
