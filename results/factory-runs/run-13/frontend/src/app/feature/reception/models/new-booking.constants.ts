import { HttpStatusCode } from '@angular/common/http';
import { GuestKind } from '@shared/api/generated/api-models';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import { RECEPTION_CHANGE_TEXT } from './reception-change.constants';
import { GUEST_KIND_TEXT, RECEPTION_TEXT } from './reception.constants';
import { NewBookingRefusalField } from './new-booking-refusal-field.enum';

/** Texts of the dialog «Нове бронювання» (FE-TEXT-01), in the language of `identity.locale`. */
export const NEW_BOOKING_TEXT = {
  title: COMMON_TEXT.newBooking,
  kindLabel: 'Для кого бронювання',
  visitor: GUEST_KIND_TEXT[GuestKind.Visitor],
  customer: GUEST_KIND_TEXT[GuestKind.Customer],
  hotel: COMMON_TEXT.hotel,
  hotelRequired: 'Оберіть готель',
  email: 'Електронна пошта клієнта',
  phone: COMMON_TEXT.phone,
  phoneHint: 'наприклад, +380671234567',
  dates: RECEPTION_TEXT.dates,
  guests: COMMON_TEXT.guests,
  room: 'Вільний номер',
  roomRequired: 'Оберіть номер',
  cancel: COMMON_TEXT.cancel,
  create: RECEPTION_TEXT.create,
  customerUnknown: (email: string): string =>
    `Клієнта з поштою ${email} немає — перевірте адресу або створіть бронювання для відвідувача`,
  roomOption: (name: string, price: string): string => `${name} ${MIDDLE_DOT} ${price} за ніч`,
  noRoomsTitle: CHANGE_FORM_TEXT.noRoomsTitle,
  noRooms: (hotel: string): string =>
    `У «${hotel}» усі номери на ці дати для цієї кількості гостей зайняті. Змініть дати або гостей.`,
  takenTitle: (room: string): string => `Номер «${room}» щойно зайняли`,
  taken: RECEPTION_CHANGE_TEXT.takenHint,
  roomsFailedTitle: 'Не вдалося завантажити вільні номери',
  roomsFailed: 'Змініть дати або гостей — номери завантажаться знову.',
  createdTitle: COMMON_TEXT.bookingCreated,
  created: (guest: string): string => `Бронювання ${guest} підтверджено.`,
  failed: "Бронювання не створено. Перевірте з'єднання й повторіть спробу.",
  otherHotel: 'Цей номер не з ваших готелів — оберіть інший.',
} as const;

/** The refusal of each field the server can name, and the words the person reads for it (DEF-FLD-09). */
export const NEW_BOOKING_REFUSAL_KINDS: Record<
  Exclude<NewBookingRefusalField, NewBookingRefusalField.Email>,
  { readonly param: string; readonly kind: AccountErrorKind }
> = {
  [NewBookingRefusalField.FirstName]: {
    param: 'visitor.firstName',
    kind: AccountErrorKind.FirstNameFormat,
  },
  [NewBookingRefusalField.LastName]: {
    param: 'visitor.lastName',
    kind: AccountErrorKind.LastNameFormat,
  },
  [NewBookingRefusalField.Phone]: { param: 'visitor.phone', kind: AccountErrorKind.PhoneFormat },
};

/** The API's parameter of the customer's e-mail. */
export const NEW_BOOKING_EMAIL_PARAM = 'email';

/** What a failed creation says when it has no field of its own (FE-ERR-05). */
export const NEW_BOOKING_FAILURE_TEXTS: FailureTexts = {
  byStatus: { [HttpStatusCode.Forbidden]: NEW_BOOKING_TEXT.otherHotel },
  fallback: NEW_BOOKING_TEXT.failed,
};
