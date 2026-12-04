import type { SelectOption } from '@shared/models/select-option.model';
import { listKnownStatuses } from './list-known-statuses.util';
import type { DeskCriteria, DeskFilterModel } from '../models/desk.model';

/**
 * What «Знайти» asks, from the filter's fields: the guest trimmed, the states the product knows, a
 * room only while the chosen hotel still has it, and the first page. The hotel is asked only of one
 * who serves several (`hotelChosen`); the booking of a notification is dropped (it was one booking,
 * not a filter).
 */
export function buildDeskCriteria(
  model: DeskFilterModel,
  rooms: readonly SelectOption[],
  hotelChosen: boolean
): DeskCriteria {
  const roomKept = model.roomId !== null && rooms.some(room => room.value === model.roomId);
  return {
    stay: model.stay,
    hotelId: hotelChosen ? model.hotelId : null,
    roomId: roomKept ? model.roomId : null,
    statuses: listKnownStatuses(model.statuses),
    guest: model.guest.trim(),
    page: 1,
    bookingId: null,
  };
}
