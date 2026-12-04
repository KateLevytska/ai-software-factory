import { HttpStatusCode } from '@angular/common/http';
import { FailureTexts } from '@core/errors/failure-texts.model';
import { COMMON_TEXT } from '@shared/models/field-texts.constants';
import { DELETE_TEXT } from '@shared/models/delete-texts.constants';
import { STAY_CHANGE_TEXT } from '@shared/ui/stay-change-dialog/stay-change-dialog.constants';

/** User-facing text of a hotel's admin page (FE-TEXT-01). */
export const ADMIN_HOTEL_TEXT = {
  newTitle: 'Новий готель',
  back: COMMON_TEXT.allHotels,
  saved: 'Готель збережено.',
  created: 'Готель додано. Тепер додайте його номери.',
  saveFailed: 'Не вдалося зберегти готель. Перевірте поля й спробуйте ще раз.',
  loadFailed: 'Не вдалося завантажити готель.',
  retry: COMMON_TEXT.retry,
  roomsTitle: 'Номери',
  roomsAfterSave: 'Номери можна додати, коли готель збережено.',
} as const;

/** The hotel form's fields (BKG-RES-001): every closed list is a choice (DEF-FORM-01). */
export const HOTEL_FORM_TEXT = {
  name: 'Назва',
  city: STAY_CHANGE_TEXT.city,
  country: 'Країна',
  stars: 'Зірок',
  description: 'Опис',
  amenities: COMMON_TEXT.amenities,
  timeZone: 'Часовий пояс',
  checkInHour: 'Час заїзду',
  mapLink: 'Посилання Google Maps',
  mapLinkHint: 'Скопіюйте посилання на місце в Google Maps — координати візьмемо з нього.',
  receptionists: 'Адміністратори рецепції',
  noReceptionists: 'Активних адміністраторів рецепції немає — додайте їх на сторінці «Персонал».',
  required: 'Заповніть це поле.',
  tooLong: (most: number) => `Не більше ${most} символів.`,
  save: COMMON_TEXT.save,
  fields: {
    mapLink: 'Не вдалося прочитати місце з посилання. Скопіюйте посилання на місце з Google Maps.',
    timeZone: 'Оберіть часовий пояс зі списку.',
    receptionistIds: 'Серед обраних є неактивний адміністратор рецепції. Оновіть сторінку.',
  } as Readonly<Record<string, string>>,
} as const;

/** The room form's fields (BKG-RES-001). */
export const ROOM_FORM_TEXT = {
  addTitle: 'Новий номер',
  editTitle: STAY_CHANGE_TEXT.room,
  name: 'Назва',
  category: COMMON_TEXT.category,
  rooms: 'Кімнат',
  capacity: 'Гостей щонайбільше',
  size: 'Площа, м²',
  features: 'Що є в номері',
  description: 'Опис',
  price: 'Ціна за ніч',
  save: COMMON_TEXT.save,
  close: COMMON_TEXT.back,
  saved: 'Номер збережено.',
  failed: 'Не вдалося зберегти номер. Перевірте поля й спробуйте ще раз.',
} as const;

/** The rooms' list of a hotel. */
export const ROOM_LIST_TEXT = {
  add: 'Додати номер',
  empty: 'У готелі ще немає номерів.',
  edit: COMMON_TEXT.change,
  remove: DELETE_TEXT.accept,
  room: STAY_CHANGE_TEXT.room,
  facts: (rooms: number, capacity: number, size: number) =>
    `${rooms} кімн. · до ${capacity} гостей · ${size} м²`,
  perNight: (price: string) => `${price} / ніч`,
} as const;

/** Why a photo was refused (DEF-IMG-01). */
export const PHOTO_FAILURES: FailureTexts = {
  fallback: 'Не вдалося прочитати чи надіслати це фото. Оберіть файл JPEG, PNG чи WebP.',
  byStatus: {
    [HttpStatusCode.PayloadTooLarge]: 'Фото завелике навіть після стиснення.',
    [HttpStatusCode.UnsupportedMediaType]: 'Цей файл не є фото JPEG, PNG чи WebP.',
  },
};
