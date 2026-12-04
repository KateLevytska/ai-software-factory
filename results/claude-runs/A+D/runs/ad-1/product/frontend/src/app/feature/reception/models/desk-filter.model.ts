import { BookingStatus } from '@shared/api/generated/api-models';
import { StayRange } from '@shared/models/stay-range.model';

/** What the front desk filters its bookings by; empty values filter nothing (BKG-DESK-001). */
export interface DeskFilterValue {
  readonly period: StayRange | null;
  readonly hotelId: string;
  readonly roomId: string;
  readonly statuses: readonly BookingStatus[];
  readonly query: string;
}

/** No filter: every booking of the staff member's hotels (`domain.desk.defaultPeriod`: none). */
export const NO_DESK_FILTER: DeskFilterValue = {
  period: null,
  hotelId: '',
  roomId: '',
  statuses: [],
  query: '',
};
