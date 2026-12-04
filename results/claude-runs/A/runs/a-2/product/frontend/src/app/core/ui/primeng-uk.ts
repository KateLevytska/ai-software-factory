import type { Translation } from 'primeng/api';

/** PrimeNG's own words (the date picker, dialogs) in Ukrainian. */
export const UK_TRANSLATION: Translation = {
  dayNames: ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота'],
  dayNamesShort: ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  dayNamesMin: ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  monthNames: [
    'Січень',
    'Лютий',
    'Березень',
    'Квітень',
    'Травень',
    'Червень',
    'Липень',
    'Серпень',
    'Вересень',
    'Жовтень',
    'Листопад',
    'Грудень',
  ],
  monthNamesShort: ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'],
  firstDayOfWeek: 1,
  today: 'Сьогодні',
  clear: 'Очистити',
  accept: 'Так',
  reject: 'Ні',
  weekHeader: 'Тж',
  dateFormat: 'dd.mm.yy',
  emptyMessage: 'Нічого не знайдено',
  emptySearchMessage: 'Нічого не знайдено',
  aria: {
    close: 'Закрити',
  },
};
