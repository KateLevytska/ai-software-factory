import { findScoreWord } from '@shared/utils/find-score-word.util';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { Amenity, BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING_STATE_WORDS } from '@shared/models/booking-words.constants';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { formatNights } from '@shared/utils/format-nights.util';
import { SAMPLE_CATEGORY, SAMPLE_CITY, SAMPLE_HOTEL_NAME } from './design-system.constants';

/** The score the gallery's cards show; its word is read from the same table the list uses. */
const SAMPLE_SCORE = 4.6;
import { MENU_SAMPLE_USER } from './menu-samples.constants';
import { listRange } from '@shared/utils/list-range.util';
import { formatPrice } from '@shared/utils/format-price.util';

const { locale, currency } = PRODUCT_CONFIG.identity;

/** The cards' samples (FE-TEXT-01), in the language of `identity.locale`: how the template's variables read (DEF-DS-06). */
export const CARD_SAMPLE_TEXT = {
  hotel: SAMPLE_HOTEL_NAME,
  place: `${SAMPLE_CITY}, Україна`,
  city: SAMPLE_CITY,
  freeRooms: '5 вільних номерів сьогодні',
  score: '4,6',
  scoreWord: findScoreWord(SAMPLE_SCORE),
  reviews: '128 відгуків',
  stars: '4 зірки',
  room: 'Стандарт з видом на ліс',
  roomNumber: 'Стандарт 101',
  category: SAMPLE_CATEGORY,
  facts: `1 кімната ${MIDDLE_DOT} 2 гості ${MIDDLE_DOT} 22 м²`,
  dates: '10 гру – 13 гру',
  guests: '2 гості',
  state: BOOKING_STATE_WORDS[BookingStatus.Requested],
  guest: MENU_SAMPLE_USER.fullName,
  client: MENU_SAMPLE_USER.role,
  phone: '+380671234567',
  view: COMMON_TEXT.view,
  book: COMMON_TEXT.book,
  details: COMMON_TEXT.details,
  confirm: CODE_STEP_TEXT.submit,
  cardContent: 'Вміст картки',
  withScore: 'з оцінкою',
  withoutScore: 'без оцінки',
  withPhoto: 'з фото',
  defaultPicture: 'без фото',
} as const;

/** The sample stay: a night's price, how many nights and the stars of the hotel. */
const SAMPLE_NIGHT_PRICE = 3200;
const SAMPLE_NIGHTS = 3;
const SAMPLE_STAR_COUNT = 4;

/** The sample's prices and nights, formatted as the product does: never a symbol written by hand. */
export const CARD_SAMPLE_VALUES = {
  night: formatPrice(SAMPLE_NIGHT_PRICE, currency, locale),
  stay: formatPrice(SAMPLE_NIGHT_PRICE * SAMPLE_NIGHTS, currency, locale),
  nights: formatNights(SAMPLE_NIGHTS, locale),
} as const;

/** The hotel's stars in the sample: one icon each. */
export const CARD_SAMPLE_STARS = listRange(1, SAMPLE_STAR_COUNT);

/** The amenities of the sample hotel. */
export const CARD_SAMPLE_AMENITIES: readonly Amenity[] = Object.values(Amenity);

/** The features of the sample room: every key of `domain.roomFeatures`. */
export const CARD_SAMPLE_FEATURES: readonly string[] = PRODUCT_CONFIG.domain.roomFeatures;

/** Where the samples' links lead: the gallery itself. */
export const CARD_SAMPLE_LINK = ['/', AppRoute.DesignSystem] as const;

/** The list's hotel card with a score and without one (a card without it passes no `ht-score`). */
export const HOTEL_CARD_SAMPLES = [
  { name: CARD_SAMPLE_TEXT.withScore, hasScore: true },
  { name: CARD_SAMPLE_TEXT.withoutScore, hasScore: false },
] as const;

/** The mosaic's hotel card with the hotel's photo and without one (the default picture). */
export const PHOTO_CARD_SAMPLES = [
  { name: CARD_SAMPLE_TEXT.withPhoto, hasPhoto: true },
  { name: CARD_SAMPLE_TEXT.defaultPicture, hasPhoto: false },
] as const;
