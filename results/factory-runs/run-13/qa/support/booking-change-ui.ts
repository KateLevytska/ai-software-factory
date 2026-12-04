import type { APIRequestContext, Locator } from '@playwright/test';
import type { Made } from './accounts.ts';
import {
  buildBookingBody,
  createBookableRoom,
  createBooking,
  createCustomerWithPhone,
  type BookableRoom,
  type BookingView,
} from './bookings.ts';
import { JOURNEY_GUESTS } from './customer-journey.ts';
import { formatShortDate, type Stay } from './dates.ts';
import { buildHotelPrefix, createRoom, type AdminRoom, type Caller } from './hotels.ts';
import { buildCityName } from './hotels-list.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The words of the change form that the customer's journey texts do not have (docs/design/screens/booking-change.md). */
export const CHANGE_TEXT = {
  datesField: 'Дати',
  cityField: 'Місто',
  priceWaits: 'Нову вартість покажемо після вибору номера',
  hotelWaits: 'Відкриється, коли ви оберете гостей і дати',
  roomWaits: 'Відкриється, коли ви оберете готель',
  noHotels: 'Немає вільних готелів',
  taken: 'щойно зайняли',
  inCity: 'У місті',
  unavailable: 'Бронювання вже не можна змінити',
  back: 'Назад',
  close: 'Закрити',
  changeCity: 'Змінити місто',
  changeDates: 'Змінити гостей і дати',
} as const;

/** The price per night of the room of the other city the form's tests make. */
export const OTHER_CITY_PRICE = 900;

/** The three ways a question is closed without answering it: its «Скасувати» or «Назад», its cross, Escape. */
enum QuestionCloser {
  Button = 'the button',
  Cross = 'the cross',
  Escape = 'Escape',
}

/** One row per way a question is closed, named as a test title names it. */
export const QUESTION_CLOSERS = [
  { name: 'its button', how: QuestionCloser.Button },
  { name: 'its cross', how: QuestionCloser.Cross },
  { name: 'Escape', how: QuestionCloser.Escape },
];

/** Closes the open question the way a person does; `buttonName` is the word of its closing button. */
export async function closeQuestion(
  question: Locator,
  how: QuestionCloser,
  buttonName: string
): Promise<void> {
  if (how === QuestionCloser.Escape) await question.page().keyboard.press('Escape');
  else if (how === QuestionCloser.Cross)
    await question.getByRole('button', { name: CHANGE_TEXT.close, exact: true }).click();
  else await question.getByRole('button', { name: buttonName, exact: true }).click();
}

/** The address of a booking's change form. */
export function buildChangeRoute(bookingId: string): string {
  return `/profile/bookings/${bookingId}/change`;
}

/** The dates of a stay as the form writes them: «1 січ. – 3 січ.». */
export function formatStayRange(stay: Stay): string {
  const { locale } = PRODUCT_CONFIG.identity;
  return `${formatShortDate(stay.checkIn, locale)} – ${formatShortDate(stay.checkOut, locale)}`;
}

/** Another customer books the room for the stay, so it is no longer free for anyone else. */
export async function createRivalBooking(
  api: APIRequestContext,
  made: Made,
  target: { room: AdminRoom; stay: Stay }
): Promise<BookingView> {
  const rival = await createCustomerWithPhone(api, made);
  return createBooking(
    api,
    rival.accessToken,
    buildBookingBody(target.room.id, target.stay, { guests: JOURNEY_GUESTS })
  );
}

/** A hotel of a city of its own with one room for the journey's party and the room's price. */
export async function createOtherCity(
  admin: Caller,
  made: Made,
  pricePerNight: number
): Promise<BookableRoom> {
  return createBookableRoom(admin, made, {
    hotel: { city: buildCityName(), name: `${buildHotelPrefix()} C` },
    room: { capacity: JOURNEY_GUESTS, pricePerNight },
  });
}

/** One more room for the journey's party in a hotel, at the price. */
export async function createSecondRoom(
  admin: Caller,
  hotelId: string,
  pricePerNight: number
): Promise<AdminRoom> {
  return createRoom(admin, hotelId, { capacity: JOURNEY_GUESTS, pricePerNight });
}
