import { maxLength, min, required, validate, type SchemaPathTree } from '@angular/forms/signals';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { ADMIN_ROOM_FORM_CONFIG } from '../admin-room-form.config';
import { RoomFormField } from '../models/room-form-field.enum';
import { ROOM_FORM_TEXT } from '../models/room-form.constants';
import type { RoomFormModel, RoomFormRefusals } from '../models/room-form.model';

const { shortTextMaxLength, descriptionMaxLength, countMin } = ADMIN_ROOM_FORM_CONFIG;

/** Checks the room's form before anything is sent (DEF-FLD-07, DEF-FLD-09, BKG-INV-002) and shows what the server refused at its field until it changes (FE-ERR-03). */
export function validateRoomForm(
  path: SchemaPathTree<RoomFormModel>,
  refusals: () => RoomFormRefusals
): void {
  const findRefusal = (field: RoomFormField) => () => refusals()[field] ?? null;
  const requireNumber = (
    field: typeof path.roomsCount,
    isValid: (value: number) => boolean,
    message: string
  ) => {
    // The field's own `min` keeps a negative number out of the control; the rule decides what is valid.
    min(field, 0, { message });
    validate(field, ({ value }) => {
      const typed = value();
      return typed !== null && isValid(typed) ? null : { kind: 'number', message };
    });
  };
  required(path.name, { message: ROOM_FORM_TEXT.nameRequired });
  validate(path.name, ({ value }) =>
    value() !== '' && value().trim() === ''
      ? { kind: 'required', message: ROOM_FORM_TEXT.nameRequired }
      : null
  );
  maxLength(path.name, shortTextMaxLength, { message: ROOM_FORM_TEXT.tooLong(shortTextMaxLength) });
  required(path.category, { message: ROOM_FORM_TEXT.categoryRequired });
  requireNumber(path.roomsCount, count => count >= countMin, ROOM_FORM_TEXT.roomsCountInvalid);
  requireNumber(path.capacity, count => count >= countMin, ROOM_FORM_TEXT.capacityInvalid);
  requireNumber(path.area, size => size > 0, ROOM_FORM_TEXT.areaInvalid);
  requireNumber(path.pricePerNight, price => price > 0, ROOM_FORM_TEXT.priceInvalid);
  maxLength(path.description, descriptionMaxLength, {
    message: ROOM_FORM_TEXT.descriptionTooLong(descriptionMaxLength),
  });
  validateServerRefusal(path.name, findRefusal(RoomFormField.Name));
  validateServerRefusal(path.category, findRefusal(RoomFormField.Category));
  validateServerRefusal(path.roomsCount, findRefusal(RoomFormField.RoomsCount));
  validateServerRefusal(path.capacity, findRefusal(RoomFormField.Capacity));
  validateServerRefusal(path.area, findRefusal(RoomFormField.Area));
  validateServerRefusal(path.features, findRefusal(RoomFormField.Features));
  validateServerRefusal(path.description, findRefusal(RoomFormField.Description));
  validateServerRefusal(path.pricePerNight, findRefusal(RoomFormField.PricePerNight));
}
