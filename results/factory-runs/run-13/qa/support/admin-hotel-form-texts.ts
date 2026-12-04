import { PRODUCT_CONFIG } from './product.ts';

/** The words of the hotel's form `/admin/hotels/new` and `/admin/hotels/:id` (docs/design/screens/admin-hotel-form.md → Text). */
export const HOTEL_FORM_TEXT = {
  newHeading: 'Новий готель',
  changeHeading: 'Змінити готель',
  name: 'Назва готелю',
  city: 'Місто',
  country: 'Країна',
  stars: 'Зірки',
  description: 'Опис готелю',
  timeZone: 'Часовий пояс',
  timeZoneSearch: 'Пошук часового поясу',
  checkInTime: 'Час заїзду',
  mapLink: 'Посилання на Google Maps',
  amenities: 'Зручності',
  receptionists: 'Рецепціоністи',
  receptionistsSearch: 'Пошук',
  back: 'Назад',
  save: 'Зберегти',
  saved: 'Готель збережено',
  leaveTitle: 'Вийти без збереження?',
  leave: 'Вийти',
  stay: 'Залишитись',
  notFound: 'Готель не знайдено',
  toList: 'До списку',
  timeZoneRequired: 'Оберіть часовий пояс зі списку',
  mapLinkRefused: 'Вставте посилання на місце з Google Maps, наприклад',
  receptionistGone: 'Цього співробітника вже немає серед активних — оберіть інших',
  coverWord: 'Головне',
} as const;

/** The rows of the three stored photos of a hotel are named «Фото N» (N from 1). */
export const STORED_PHOTO_FIRST = 'Фото 1';
export const STORED_PHOTO_SECOND = 'Фото 2';
export const STORED_PHOTO_THIRD = 'Фото 3';
/** How many photos the hotels the form tests change have. */
export const HOTEL_PHOTO_COUNT = 3;

/** A time zone the server accepts and the test's list offers; the search finds it by this text. */
export const SAMPLE_TIME_ZONE = 'Europe/Berlin';
/** What the zone's search is typed with: it matches one zone only. */
export const SAMPLE_TIME_ZONE_SEARCH = 'Europe/Ber';
/** The stars the form chooses for a new hotel. */
export const FORM_STARS = 4;
/** The amenity the form chooses: the key the API keeps (its word is in `AMENITY_WORDS`). */
export enum FormAmenity {
  Wifi = 'wifi',
}
/** The time the check-in field is filled with when a test changes it. */
export const SAMPLE_CHECK_IN_TIME = '15:30';
/** The country a form chooses from its list (the list is in the product's language). */
export const SAMPLE_COUNTRY = 'Україна';
/** The place a saved map link points to. */
export const FORM_LATITUDE = 48.45;
export const FORM_LONGITUDE = 24.57;
/** The words a refusal of the server carries that the client must not show (DEF-FLD-09). */
export const RAW_SERVER_MESSAGE = 'raw server words about the field';
/** The path of the API's save of a hotel and of its photos, which the page sends. */
export const HOTEL_SAVE_PATH = /^\/admin\/hotels(\/[^/]+)?$/;
export const PHOTO_UPLOAD_PATH = '/admin/photos';
/** The sizes the browser sends besides the photo itself (`photos.srcsetWidths` without the large one, which is the photo). */
export const RENDITION_SIZES = Object.keys(PRODUCT_CONFIG.photos.srcsetWidths).filter(
  size => size !== 'large'
);
