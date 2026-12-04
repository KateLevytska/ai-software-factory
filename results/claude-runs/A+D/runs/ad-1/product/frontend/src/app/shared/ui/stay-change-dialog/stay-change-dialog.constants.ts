import { COMMON_TEXT } from '@shared/models/field-texts.constants';
/** Texts of the booking's change form (FE-TEXT-01). */
export const STAY_CHANGE_TEXT = {
  city: 'Місто',
  chooseCity: 'Оберіть місто',
  stay: 'Гості й дати',
  guests: COMMON_TEXT.guests,
  hotel: 'Готель',
  chooseHotel: 'Оберіть готель',
  noHotels: 'На ці дати в місті немає вільних готелів.',
  room: 'Номер',
  chooseRoom: 'Оберіть номер',
  noRooms: 'На ці дати немає вільних номерів для цієї кількості гостей.',
  save: COMMON_TEXT.change,
  close: COMMON_TEXT.cancel,
} as const;
