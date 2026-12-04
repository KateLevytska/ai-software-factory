import { JOURNEY_TEXT } from './customer-journey-texts.ts';
import { PROFILE_TEXT } from './profile-texts.ts';

/** The words of the room's dialog and the questions that follow it (docs/design/screens/booking.md, §9). */
export const BOOKING_TEXT = {
  book: 'Забронювати',
  details: 'Докладніше',
  close: 'Закрити',
  back: 'Назад',
  search: 'Знайти',
  signInTitle: 'Увійдіть, щоб забронювати',
  signIn: 'Увійти',
  register: 'Зареєструватися',
  home: 'Головна',
  phoneTitle: 'Вкажіть телефон',
  phone: 'Телефон',
  phoneFormat: PROFILE_TEXT.phoneInvalid,
  bookedTitle: 'Бронювання створено',
  waiting: JOURNEY_TEXT.waitingForHotel,
  myBookings: 'Бронювання',
  checkIn: 'Заїзд',
  checkOut: 'Виїзд',
  guests: 'Гості',
  perNight: 'За ніч',
  noRooms: 'Вільних номерів немає',
} as const;
