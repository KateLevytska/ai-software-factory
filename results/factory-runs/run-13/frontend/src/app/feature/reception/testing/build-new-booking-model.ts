import { GuestKind } from '@shared/api/generated/api-models';
import type { NewBookingFormModel } from '../models/new-booking.model';

/** The dialog's fields filled for a visitor, a stay and a room, unless told otherwise. */
export function buildNewBookingModel(
  overrides: Partial<NewBookingFormModel> = {}
): NewBookingFormModel {
  return {
    kind: GuestKind.Visitor,
    hotelId: 'h-1',
    firstName: 'Марія',
    lastName: 'Шевченко',
    phone: '+380501112233',
    email: '',
    stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' },
    guests: 2,
    roomId: 'r-1',
    ...overrides,
  };
}
