import type { BookingStatus, Role } from '../api/models';

/** Formats of the product's language (uk-UA) and currency (₴). */

const LOCALE = 'uk-UA';
const pluralRules = new Intl.PluralRules(LOCALE);
const numberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

/** Picks the Ukrainian form of a word for a number: [one, few, many]. */
export function plural(count: number, forms: readonly [string, string, string]): string {
  const rule = pluralRules.select(count);
  const word = rule === 'one' ? forms[0] : rule === 'few' ? forms[1] : forms[2];
  return `${count} ${word}`;
}

export const guestsLabel = (count: number) => plural(count, ['гість', 'гості', 'гостей']);
export const nightsLabel = (count: number) => plural(count, ['ніч', 'ночі', 'ночей']);
export const roomsLabel = (count: number) => plural(count, ['номер', 'номери', 'номерів']);
export const reviewsLabel = (count: number) => plural(count, ['відгук', 'відгуки', 'відгуків']);
export const starsLabel = (count: number) => plural(count, ['зірка', 'зірки', 'зірок']);

/** «2 200 ₴». */
export function money(amount: number): string {
  return `${numberFormat.format(amount)} ₴`;
}

export const perNight = (amount: number) => `${money(amount)} за ніч`;

const dateFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortDateFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** A calendar date 'YYYY-MM-DD' of a hotel: «12 груд. 2026 р.». */
export function formatDate(date: string): string {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}

export function formatDateRange(checkIn: string, checkOut: string): string {
  const sameYear = checkIn.slice(0, 4) === checkOut.slice(0, 4);
  const start = sameYear ? shortDateFormat.format(new Date(`${checkIn}T00:00:00Z`)) : formatDate(checkIn);
  return `${start} – ${formatDate(checkOut)}`;
}

/** An instant in the viewer's time zone: «2 груд., 14:05». */
export function formatInstant(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

export function formatScore(score: number | null): string {
  return score === null ? 'Ще немає оцінок' : score.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export const ROLE_LABELS: Record<Role, string> = {
  customer: 'Клієнт',
  receptionist: 'Адміністратор рецепції',
  admin: 'Адміністратор',
};

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Очікує підтвердження',
  confirmed: 'Підтверджено',
  call_requested: 'Готель просить про дзвінок',
  rejected: 'Відхилено',
  cancelled: 'Скасовано',
};

/** Calendar dates as 'YYYY-MM-DD' strings. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Today in the viewer's time zone as 'YYYY-MM-DD'. */
export function localToday(now: Date = new Date()): string {
  return toIsoDate(now);
}

/** A Date of a date picker (local midnight) to 'YYYY-MM-DD' and back. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromIsoDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
