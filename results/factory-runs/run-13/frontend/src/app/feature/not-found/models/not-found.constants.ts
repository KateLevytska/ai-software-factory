import { LAYOUT_TEXT } from '@core/layout/layout.constants';

/** Texts of the page of an unknown address (FE-TEXT-01), in the language of `identity.locale`. */
export const NOT_FOUND_TEXT = {
  title: 'Сторінку не знайдено',
  lead: 'За цією адресою нічого немає. Перевірте посилання або поверніться на головну сторінку.',
  /** The word of the link home is the menu's own, written once. */
  home: LAYOUT_TEXT.home,
} as const;
