import { DateRangeTexts } from '@shared/models/date-range-texts.model';
import { PagerTexts } from '@shared/models/pager-texts.model';
import { PluralForms } from '@shared/utils/choose-plural.util';
import { choosePlural } from '@shared/utils/choose-plural.util';
import { formatStay } from '@shared/utils/format-stay.util';

export const NIGHT_FORMS: PluralForms = { one: 'ніч', few: 'ночі', many: 'ночей' };
export const GUEST_FORMS: PluralForms = { one: 'гість', few: 'гості', many: 'гостей' };
export const HOTEL_FORMS: PluralForms = { one: 'готель', few: 'готелі', many: 'готелів' };
export const ROOM_FORMS: PluralForms = { one: 'номер', few: 'номери', many: 'номерів' };
export const BOOKING_FORMS: PluralForms = {
  one: 'бронювання',
  few: 'бронювання',
  many: 'бронювань',
};

/** The stay's date field, the same on every search and booking form (BKG-INV-003, DEF-UI-13). */
export const STAY_FIELD_TEXT: DateRangeTexts = {
  checkIn: 'Заїзд',
  checkOut: 'Виїзд',
  empty: 'Оберіть дату',
  summary: (stay, nights) =>
    `${choosePlural(nights, NIGHT_FORMS)} · ${formatStay(stay.checkIn, stay.checkOut)}`,
  pickBoth: 'Оберіть заїзд і виїзд',
  calendarLabel: 'Дати перебування',
  clear: 'Очистити',
  apply: 'Застосувати',
};

/** Every pager of the product. */
export const PAGER_TEXT: PagerTexts = {
  label: 'Сторінки',
  previous: 'Попередня',
  next: 'Наступна',
  page: number => `Сторінка ${number}`,
};
