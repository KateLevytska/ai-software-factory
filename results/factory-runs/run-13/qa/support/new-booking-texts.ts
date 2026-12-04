import { buildSpacedPattern } from './card-texts.ts';

/** The words of the desk's dialog «Нове бронювання» as its approved design writes them (reception-booking.html, dialog-new-*). */
export const NEW_BOOKING_TEXT = {
  title: 'Нове бронювання',
  visitor: 'Відвідувач',
  customer: 'Клієнт',
  firstName: "Ім'я",
  lastName: 'Прізвище',
  phone: 'Телефон',
  email: 'Електронна пошта клієнта',
  period: 'Заїзд — виїзд',
  calendar: 'Дати перебування',
  moreGuests: 'Більше',
  room: 'Вільний номер',
  hotel: 'Готель',
  cancel: 'Скасувати',
  create: 'Створити',
  createdTitle: 'Бронювання створено',
  noRoomsTitle: 'Немає вільних номерів',
  takenHint: 'Оберіть інший із вільних на ці дати.',
} as const;

/** The toast's second line: «Бронювання Ім'я Прізвище підтверджено.» */
export function buildCreatedText(firstName: string, lastName: string): string {
  return `Бронювання ${firstName} ${lastName} підтверджено.`;
}

/** The reason under the e-mail of a customer who has no account: «Клієнта з поштою … немає — …». */
export function buildNoCustomerText(email: string): string {
  return `Клієнта з поштою ${email} немає — перевірте адресу або створіть бронювання для відвідувача`;
}

/**
 * A room's option as the approved design writes it: «<room name> · <price per night> за ніч», the price in the product's currency
 * (DEF-PRC-01). The whole text is matched, spaces of any kind, so another currency or a longer amount does not pass.
 */
export function buildOptionPattern(roomName: string, price: string): RegExp {
  const { source } = buildSpacedPattern(`${roomName} · ${price} за ніч`);
  return new RegExp(`^\\s*${source}\\s*$`);
}
