import { COMMON_TEXT } from '@shared/models/field-texts.constants';

/** Texts of the photos' section of a form (FE-TEXT-01, DEF-UI-14). */
export const PHOTO_LIST_TEXT = {
  title: 'Фото',
  hint: 'Перше фото — обкладинка. Можна обрати кілька файлів одразу; зміни збережуться кнопкою «Зберегти».',
  add: COMMON_TEXT.add,
  empty: 'Фото ще немає.',
  cover: 'Обкладинка',
  uploading: 'Завантажується…',
  earlier: 'Перемістити раніше',
  later: 'Перемістити пізніше',
  remove: 'Прибрати фото',
} as const;
