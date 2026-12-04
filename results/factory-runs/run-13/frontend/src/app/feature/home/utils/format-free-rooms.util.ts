import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { FREE_ROOM_WORDS, HOME_TEXT } from '../models/home.constants';

/** The rooms free tonight in words, with the plural of the locale: «1 вільний номер сьогодні», «Сьогодні вільних номерів немає» (BKG-HOME-001). */
export function formatFreeRooms(count: number, locale: string): string {
  if (count === 0) return HOME_TEXT.noFreeRooms;
  return `${count} ${findPluralNoun(FREE_ROOM_WORDS, count, locale)}`;
}
