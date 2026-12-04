import type { AppError } from '@core/errors/app-error.model';
import { describeFormRefusals } from '@shared/validators/describe-form-refusals.util';
import { ROOM_FORM_TEXT } from '../models/room-form.constants';
import type { RoomFormModel, RoomFormRefusals } from '../models/room-form.model';
import { readSentRoomValue } from './read-sent-room-value.util';

/**
 * The fields of the form the server refused (FE-ERR-03), each with the value that was sent and the
 * app's own words for that field (DEF-FLD-09). A field the form does not have gives none, so a
 * failure the fields do not explain is said by the page instead.
 */
export function describeRoomRefusals(
  error: AppError | null,
  sent: RoomFormModel | null
): RoomFormRefusals {
  return describeFormRefusals(
    error,
    ROOM_FORM_TEXT.refused,
    sent === null ? null : field => readSentRoomValue(sent, field)
  );
}
