import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SearchRuleField } from '../validators/search-rule-field.enum';
import type { BookingChangeStart, StayFormModel } from './booking-change.model';
import { COMMON_TEXT } from './common-text.constants';

/** What the change forms of the customer and of the front desk say alike (FE-TEXT-01), in the language of `identity.locale`. */
export const CHANGE_FORM_TEXT = {
  title: 'Зміна бронювання',
  dates: 'Дати',
  guests: COMMON_TEXT.guests,
  retry: COMMON_TEXT.retry,
  back: COMMON_TEXT.back,
  change: COMMON_TEXT.edit,
  cancel: COMMON_TEXT.cancel,
  choose: 'Обрати',
  chosen: 'Обрано',
  loadFailedTitle: COMMON_TEXT.bookingsLoadFailed,
  choicesFailedTitle: 'Не вдалося завантажити варіанти',
  checkConnection: COMMON_TEXT.checkConnection,
  notFoundTitle: COMMON_TEXT.bookingNotFound,
  windowClosedTitle: 'Бронювання вже не можна змінити',
  saveFailed: 'Не вдалося змінити бронювання. Спробуйте ще раз.',
  stayTitle: 'Гості та дати',
  stayChange: 'Змінити гостей і дати',
  afterStay: 'Відкриється, коли ви оберете гостей і дати',
  roomTitle: COMMON_TEXT.room,
  roomChange: COMMON_TEXT.editRoom,
  confirmTitle: 'Змінити бронювання?',
  saved: 'Бронювання змінено',
  pricePendingTitle: 'Нову вартість покажемо після вибору номера',
  noRoomsTitle: 'Немає вільних номерів',
  noRooms: 'У цьому готелі немає вільних номерів на ці дати й для цієї кількості гостей.',
  takenTitle: (roomName: string) => `Номер «${roomName}» щойно зайняли`,
  lead: (hotelName: string, dates: string) => `Бронювання в «${hotelName}», ${dates}`,
} as const;

/** The second step with nothing chosen: no dates, the fewest guests. */
export const EMPTY_STAY_FORM: StayFormModel = {
  stay: null,
  guests: PRODUCT_CONFIG.domain.stay.guestsMin,
};

/** The booking before it is read: nothing chosen, so the form is empty until it comes. */
export const EMPTY_CHANGE_START: BookingChangeStart = {
  city: null,
  stayForm: EMPTY_STAY_FORM,
  hotel: null,
  room: null,
  timeZone: undefined,
  lead: '',
  canChange: true,
};

/** The field of the stay step each parameter a 422 names belongs to (the dates and the guests; UC-9, UC-17). */
export const CHANGE_FIELD_BY_PARAM: Readonly<Record<string, SearchRuleField>> = {
  checkIn: SearchRuleField.Dates,
  checkOut: SearchRuleField.Dates,
  guests: SearchRuleField.Guests,
};
