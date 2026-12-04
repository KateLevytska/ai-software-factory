import { COMMON_TEXT } from './common-text.constants';

/** Words of the front desk's page head and filter (FE-TEXT-01), shared by the page and the design system's gallery. */
export const DESK_TEXT = {
  leadOne: 'Бронювання вашого готелю',
  leadMany: 'Бронювання ваших готелів',
  hotel: COMMON_TEXT.hotel,
  room: COMMON_TEXT.room,
  states: 'Стан',
  guest: "Ім'я або телефон гостя",
  confirmTitle: 'Підтвердити бронювання?',
  search: COMMON_TEXT.search,
} as const;
