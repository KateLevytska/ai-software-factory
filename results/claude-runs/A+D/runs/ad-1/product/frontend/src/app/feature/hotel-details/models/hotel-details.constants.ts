import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { DetailHeaderTexts } from '@shared/models/detail-header-texts.model';
import { PhotoGalleryTexts } from '@shared/models/photo-gallery-texts.model';
import { ScoreCardTexts } from '@shared/models/score-card-texts.model';
import { GUEST_FORMS, ROOM_FORMS } from '@shared/models/stay-texts.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';

const ROOMS_TITLE = 'Вільні номери';

/** The words of a score, the highest band first (BKG-REV-001: the mean on the rating scale). */
const VERDICTS: readonly { from: number; words: string }[] = [
  { from: 4.5, words: 'Чудово' },
  { from: 4, words: 'Дуже добре' },
  { from: 3, words: 'Добре' },
  { from: 0, words: 'Задовільно' },
];

/** User-facing text of a hotel's page (FE-TEXT-01). */
export const HOTEL_DETAILS_TEXT = {
  hotels: COMMON_TEXT.hotels,
  stars: (stars: number) => `${stars} із 5 зірок`,
  about: 'Про готель',
  amenities: COMMON_TEXT.amenities,
  score: 'Оцінка гостей',
  location: 'Розташування',
  viewOnMap: 'Відкрити на мапі',
  rooms: ROOMS_TITLE,
  guests: COMMON_TEXT.guests,
  roomCount: 'Кімнат у номері',
  anyRoomCount: 'Будь-яка кількість кімнат',
  category: COMMON_TEXT.category,
  anyCategory: 'Усі категорії',
  find: COMMON_TEXT.find,
  chooseStay: 'Оберіть дати й кількість гостей, щоб побачити вільні номери.',
  found: (count: number) => `Знайдено ${choosePlural(count, ROOM_FORMS)}`,
  none: 'На ці дати вільних номерів немає. Спробуйте інші дати або менше гостей.',
  failed: 'Не вдалося завантажити номери.',
  retry: COMMON_TEXT.retry,
  facts: (rooms: number, capacity: number, area: number) =>
    `${choosePlural(rooms, { one: 'кімната', few: 'кімнати', many: 'кімнат' })} · до ${choosePlural(capacity, GUEST_FORMS)} · ${area} м²`,
  perNight: (price: string) => `${price} за ніч`,
  forStay: (price: string, nights: string) => `${price} за ${nights}`,
  details: COMMON_TEXT.details,
  book: 'Забронювати',
  close: COMMON_TEXT.close,
  phone: 'Телефон для зв’язку',
  phoneHint: 'Готель зателефонує, якщо щось уточнить',
  booked: 'Бронювання створено. Воно чекає на підтвердження готелю.',
  myBookings: COMMON_TEXT.myBookings,
  taken: 'Цей номер щойно забронювали. Ми оновили список вільних номерів.',
  bookFailed: 'Не вдалося забронювати. Спробуйте ще раз.',
  onlyGuests: 'Бронювати можуть гості з обліковим записом.',
  signInTitle: 'Потрібен вхід',
  signInLead:
    'Щоб забронювати, увійдіть або зареєструйтесь — ми повернемо вас до цього готелю й дат.',
  signIn: FIELD_TEXT.signIn,
  register: COMMON_TEXT.register,
  home: 'На головну',
  missing: 'Такого готелю немає.',
  header: { crumbsLabel: 'Навігаційний ланцюжок' } satisfies DetailHeaderTexts,
  scoreCard: {
    verdict: (score: number) => VERDICTS.find(band => score >= band.from)?.words ?? '',
    outOf: 'з 5',
    mapLabel: 'Готель на мапі',
  } satisfies ScoreCardTexts,
  gallery: {
    allPhotos: (count: number) => `Фото · ${count}`,
    photoAlt: (position: number, count: number) => `Фото ${position} з ${count}`,
    viewerLabel: 'Фото готелю',
    thumbnails: 'Мініатюри',
  } satisfies PhotoGalleryTexts,
} as const;
