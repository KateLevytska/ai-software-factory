import { ROLE_WORD } from './header-texts.ts';
import { AccountRole } from './accounts.ts';
import { formatShortDate, pickPluralForm } from './dates.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The words of `/reception` in the product's language, as its approved design (reception.md §9) writes them. */
export const RECEPTION_TEXT = {
  lead: 'Бронювання вашого готелю',
  periodLabel: 'Заїзд — виїзд',
  roomLabel: 'Номер',
  statesLabel: 'Стан',
  hotelLabel: 'Готель',
  guestLabel: "Ім'я або телефон гостя",
  search: 'Знайти',
  create: 'Створити',
  customer: 'Клієнт',
  visitor: 'Відвідувач',
  emptyTitle: 'Бронювань не знайдено',
  reset: 'Скинути',
  errorTitle: 'Не вдалося завантажити бронювання',
  retry: 'Повторити',
  notFoundHint: 'Такого бронювання, готелю чи номера немає серед ваших',
  fromNotification: 'Бронювання зі сповіщення',
  all: 'Усі',
  nextPage: 'Наступна сторінка',
  apply: 'Застосувати',
  nextMonth: 'Наступний місяць',
} as const;

/** The state words of a desk card, by the state the API sends (reception.md §5). */
const STATE_WORDS = {
  REQUESTED: 'Очікує підтвердження',
  NEEDS_CALL: 'Потрібен дзвінок',
  CONFIRMED: 'Підтверджено',
  IN_PROGRESS: 'Триває проживання',
  COMPLETED: 'Завершено',
  CANCELLED: 'Скасовано',
  REJECTED: 'Відхилено',
};

const LOCALE = PRODUCT_CONFIG.identity.locale;

/** «Вітаємо, Ім'я Прізвище (Рецепціоніст)»: the page's one h1. */
export function buildGreeting(firstName: string, lastName: string): string {
  return `Вітаємо, ${firstName} ${lastName} (${ROLE_WORD[AccountRole.Receptionist]})`;
}

/** The number of bookings in words: «1 бронювання», «3 бронювання», «5 бронювань». */
export function buildBookingsCount(count: number): string {
  const word = pickPluralForm(count, LOCALE, {
    one: 'бронювання',
    few: 'бронювання',
    many: 'бронювань',
    other: 'бронювань',
  });
  return `${count} ${word}`;
}

/** The nights of a card in words: «1 ніч», «2 ночі», «5 ночей». */
function buildNightsText(nights: number): string {
  const word = pickPluralForm(nights, LOCALE, {
    one: 'ніч',
    few: 'ночі',
    many: 'ночей',
    other: 'ночей',
  });
  return `${nights} ${word}`;
}

/** The guests of a card in words: «1 гість», «3 гості», «5 гостей». */
export function buildGuestsText(guests: number): string {
  const word = pickPluralForm(guests, LOCALE, {
    one: 'гість',
    few: 'гості',
    many: 'гостей',
    other: 'гостей',
  });
  return `${guests} ${word}`;
}

/** The heading of a card: «12 груд. – 14 груд. · 2 ночі». */
export function buildStayHeading(checkIn: string, checkOut: string, nights: number): string {
  const range = `${formatShortDate(checkIn, LOCALE)} – ${formatShortDate(checkOut, LOCALE)}`;
  return `${range} · ${buildNightsText(nights)}`;
}

/** The line of a card that says whom the booking is for: «Клієнт Ім'я Прізвище» or «Відвідувач Ім'я Прізвище». */
export function buildGuestLine(word: string, firstName: string, lastName: string): string {
  return `${word} ${firstName} ${lastName}`;
}

const LONG_NAME_WORDS = 8;

/** A room name that wraps on a card (a short text, within `fields.shortTextMaxLength`): the card of it is the tallest unless the row stretches. */
export function buildLongName(): string {
  return `QA ${'Дуже довга назва номера '.repeat(LONG_NAME_WORDS)}`.trim();
}

/** The count once a period is chosen: «1 бронювання на 11 груд. – 13 груд.». */
export function buildPeriodCount(count: number, from: string, to: string): string {
  return `${buildBookingsCount(count)} на ${formatShortDate(from, LOCALE)} – ${formatShortDate(to, LOCALE)}`;
}

/** The word of a state the desk shows; throws for a state the approved design does not list. */
export function readStateWord(state: string): string {
  const word = (STATE_WORDS as Record<string, string | undefined>)[state];
  if (word === undefined) throw new Error(`no word for the state ${state}`);
  return word;
}
