import { COMMON_TEXT } from '@shared/models/field-texts.constants';
import { ROOM_FORMS } from '@shared/models/stay-texts.constants';
import { ShowcaseTexts } from '@shared/models/showcase-texts.model';
import { choosePlural } from '@shared/utils/choose-plural.util';

const HERO_TITLE = 'Готелі, які ви обираєте самі';
const SHOWCASE_TITLE = 'Популярні';

/** User-facing text of the home page (FE-TEXT-01). */
export const HOME_TEXT = {
  title: HERO_TITLE,
  lead: 'Знайдіть вільний номер на свої дати в готелях мережі — і бронюйте за хвилину.',
  find: COMMON_TEXT.find,
  all: COMMON_TEXT.allHotels,
  showcase: SHOWCASE_TITLE,
  accent: 'готелі',
  stars: (stars: number) => `${stars} із 5 зірок`,
  freeTonight: (count: number) =>
    count
      ? `Вільно сьогодні: ${choosePlural(count, ROOM_FORMS)}`
      : 'Сьогодні вільних номерів немає',
  states: {
    loading: 'Завантажуємо популярні готелі',
    empty: 'Готелі ще не додано.',
    failed: COMMON_TEXT.hotelsFailed,
    retry: COMMON_TEXT.retry,
  } satisfies ShowcaseTexts,
} as const;
