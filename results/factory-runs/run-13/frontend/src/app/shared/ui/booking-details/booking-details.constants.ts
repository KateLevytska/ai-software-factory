/** Texts of `ht-booking-details` (FE-TEXT-01), in the language of `identity.locale`. */
export const BOOKING_DETAILS_TEXT = {
  room: 'Номер:',
  hotelPage: 'Сторінка готелю',
  /** When the booking was made and in whose time the dates are: «Створено 8 груд. 2026, 14:32. Дати — за часом готелю: Kyiv, GMT+2.» */
  created: (createdAt: string, timeZone: string) =>
    `Створено ${createdAt}. Дати — за часом готелю: ${timeZone}.`,
} as const;
