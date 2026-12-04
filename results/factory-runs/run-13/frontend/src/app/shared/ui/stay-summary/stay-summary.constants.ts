import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** Texts of `ht-stay-summary` (FE-TEXT-01), in the language of `identity.locale`. */
export const STAY_SUMMARY_TEXT = {
  checkIn: 'Заїзд',
  checkOut: 'Виїзд',
  guests: COMMON_TEXT.guests,
  perNight: 'За ніч',
  /** «14:00» as it follows the check-in day: «10 груд. 2026, з 14:00». */
  from: (time: string) => `з ${time}`,
  /** The total's term: «Разом за 3 ночі». */
  total: (nights: string) => `Разом за ${nights}`,
} as const;
