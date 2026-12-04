import { formatShortDate } from './dates.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { buildGuestsText } from './reception-texts.ts';

/** The words only the desk's change page has (docs/design/screens/reception-booking.md §9); the words it shares with the customer's change are `JOURNEY_TEXT`, the calendar's `RECEPTION_TEXT`. */
export const DESK_CHANGE_TEXT = {
  pinned: 'Закріплено',
  hotelStep: 'Готель',
  changeDates: 'Змінити гостей і дати',
  changeRoom: 'Змінити номер',
  datesField: 'Дати',
  guestsGroup: 'Гості',
  moreGuests: 'Більше',
  notice: 'Стан бронювання не зміниться',
  back: 'Назад',
  noRooms: 'Немає вільних номерів',
  closedTitle: 'Бронювання вже не можна змінити',
  closedHint: `До заїзду менше ${PRODUCT_CONFIG.domain.stay.changeWindowHours} год або стан бронювання змінився.`,
  moreActions: 'Інші дії',
} as const;

/** A stay as the desk writes it: «12 груд. – 14 груд.». */
export function buildStayRange(checkIn: string, checkOut: string): string {
  const locale = PRODUCT_CONFIG.identity.locale;
  return `${formatShortDate(checkIn, locale)} – ${formatShortDate(checkOut, locale)}`;
}

/** The title of the message that says a room was taken meanwhile: «Номер «Стандарт 101» щойно зайняли». */
export function buildTakenTitle(roomName: string): string {
  return `Номер «${roomName}» щойно зайняли`;
}

/** The line under the page's heading that names the booking: «Бронювання <guest> у «<hotel>», <stay>». */
export function buildChangeLead(guest: string, hotelName: string, stay: string): string {
  return `Бронювання ${guest} у «${hotelName}», ${stay}`;
}

/** What a closed step of the form says: «1 гість · 12 груд. – 14 груд.». */
export function buildStepSummary(guests: number, checkIn: string, checkOut: string): string {
  return `${buildGuestsText(guests)} · ${buildStayRange(checkIn, checkOut)}`;
}
