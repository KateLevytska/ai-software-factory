import { addDays, daysBetween, isIsoDate, zonedInstant } from '../../core/dates.ts';
import type { FieldErrors } from '../../core/errors.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';

/**
 * The rules of a stay: it starts today or later (the hotel's today), at most `windowDays` ahead,
 * and lasts from one night to `maxNights` nights. Returns field errors, or null when the stay is fine.
 */
export function stayProblems(checkIn: string, checkOut: string, today: string, options = { allowPastCheckIn: false }) {
  const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;
  const problems: FieldErrors = {};
  if (!isIsoDate(checkIn)) problems['checkIn'] = 'Вкажіть дату заїзду';
  if (!isIsoDate(checkOut)) problems['checkOut'] = 'Вкажіть дату виїзду';
  if (Object.keys(problems).length) return problems;

  if (checkIn < today && !options.allowPastCheckIn) {
    problems['checkIn'] = 'Дата заїзду вже минула. Виберіть сьогоднішню або пізнішу дату';
  } else if (checkIn > addDays(today, windowDays)) {
    problems['checkIn'] = `Бронювання відкрите на ${windowDays} днів наперед. Виберіть ранішу дату заїзду`;
  }
  const nights = daysBetween(checkIn, checkOut);
  if (nights < 1) problems['checkOut'] = 'Дата виїзду має бути пізніше дати заїзду';
  else if (nights > maxNights)
    problems['checkOut'] = `Проживання триває не більше ${maxNights} ночей. Виберіть ранішу дату виїзду`;
  return Object.keys(problems).length ? problems : null;
}

/** The last instant a customer may change or cancel a booking: `changeWindowHours` before check-in. */
export function changeDeadline(checkIn: string, checkInTime: string, timeZone: string): Date {
  const start = zonedInstant(checkIn, checkInTime, timeZone);
  return new Date(start.getTime() - PRODUCT_CONFIG.domain.stay.changeWindowHours * 3_600_000);
}

/** The instant a stay ends: the check-out time of the hotel on the check-out date. */
export function checkOutInstant(checkOut: string, checkOutTime: string, timeZone: string): Date {
  return zonedInstant(checkOut, checkOutTime, timeZone);
}
