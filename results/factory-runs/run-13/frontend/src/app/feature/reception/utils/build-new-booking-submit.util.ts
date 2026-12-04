import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import type { NewBookingFormModel, NewBookingSubmit } from '../models/new-booking.model';
import { buildDeskCreateRequest } from './build-desk-create-request.util';

/**
 * What the dialog hands over for a valid form: the request (UC-18) with the name of the chosen room,
 * for the notice of a room taken meanwhile. Nothing without a stay and a chosen room.
 */
export function buildNewBookingSubmit(
  model: NewBookingFormModel,
  offer: RoomOfferViewModel | undefined
): NewBookingSubmit | null {
  const request = buildDeskCreateRequest(model);
  if (request === null || offer === undefined) return null;
  return { request, roomName: offer.name };
}
