import { formatFieldValue } from '@shared/validators/format-field-value.util';
import type { RoomFormField } from '../models/room-form-field.enum';
import type { RoomFormModel } from '../models/room-form.model';

/** The value of a field as the form sent it, in one string to compare with what it holds later. */
export function readSentRoomValue(model: RoomFormModel, field: RoomFormField): string {
  return formatFieldValue(model[field]);
}
