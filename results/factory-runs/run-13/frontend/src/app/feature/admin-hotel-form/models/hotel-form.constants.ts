import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { HotelFormField } from './hotel-form-field.enum';

/** User-facing text of the hotel's form (FE-TEXT-01), in the language of `identity.locale`. */
export const HOTEL_FORM_TEXT = {
  sectionPlace: 'Назва й місце',
  sectionTime: 'Час і мапа',
  sectionPeople: 'Зручності й персонал',
  sectionPhotos: COMMON_TEXT.photos,
  name: 'Назва готелю',
  nameHint: 'наприклад, Forest Lodge',
  city: COMMON_TEXT.city,
  cityHint: 'наприклад, Яремче',
  country: 'Країна',
  stars: 'Зірки',
  description: 'Опис готелю',
  timeZone: COMMON_TEXT.timeZone,
  timeZoneHint: 'Дати бронювань — за часом готелю',
  timeZoneSearch: COMMON_TEXT.timeZoneSearch,
  arrival: 'Час заїзду',
  arrivalHint: `за замовчуванням ${PRODUCT_CONFIG.domain.stay.checkInTime}`,
  mapLink: 'Посилання на Google Maps',
  mapLinkHint: 'Вставте посилання на місце з Google Maps',
  amenities: COMMON_TEXT.amenities,
  receptionists: 'Рецепціоністи',
  receptionistsHint: 'Можна додати пізніше',
  receptionistsFailed:
    'Не вдалося завантажити рецепціоністів. Повторіть, щоб не втратити поточних.',
  back: COMMON_TEXT.back,
  save: COMMON_TEXT.save,
  retry: COMMON_TEXT.retry,
  errorTitle: 'Не вдалося зберегти готель',
  errorHint: COMMON_TEXT.savedInForm,
  nameRequired: 'Вкажіть назву готелю',
  cityRequired: 'Вкажіть місто',
  countryRequired: 'Оберіть країну зі списку',
  starsRequired: 'Оберіть кількість зірок',
  tooLong: (limit: number): string => `Не більше ${limit} символів`,
  timeZoneRequired: 'Оберіть часовий пояс зі списку',
  arrivalInvalid: 'Вкажіть час заїзду у форматі 14:00',
  mapLinkRequired: 'Вставте посилання на місце з Google Maps',
  /** What each field says when the server refused it (422): in the app's words, never the server's (FE-TEXT-01). */
  refused: {
    [HotelFormField.Name]: 'Вкажіть назву готелю',
    [HotelFormField.City]: 'Вкажіть місто',
    [HotelFormField.Country]: 'Оберіть країну зі списку',
    [HotelFormField.Stars]: 'Оберіть кількість зірок',
    [HotelFormField.Description]: 'Скоротіть опис готелю',
    [HotelFormField.TimeZone]: 'Оберіть часовий пояс зі списку',
    [HotelFormField.CheckInTime]: 'Вкажіть час заїзду у форматі 14:00',
    [HotelFormField.MapLink]:
      'Вставте посилання на місце з Google Maps, наприклад https://maps.app.goo.gl/…',
    [HotelFormField.Amenities]: 'Оберіть зручності зі списку',
    [HotelFormField.ReceptionistIds]:
      'Цього співробітника вже немає серед активних — оберіть інших',
  },
} as const;
