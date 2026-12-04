import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PRELOADER_TEXT } from '@shared/models/preloader.constants';

/** Texts of `ht-photos-queue` (FE-TEXT-01), in the language of `identity.locale`. */
export const PHOTOS_QUEUE_TEXT = {
  add: 'Додати фото',
  limit: (size: string): string => `до ${size}`,
  empty: 'Фото ще немає: на сторінці буде зображення за замовчуванням.',
  mainSuffix: ' · Головне',
  main: 'Головне',
  uploading: PRELOADER_TEXT.label,
  up: (name: string): string => `Вище: ${name}`,
  down: (name: string): string => `Нижче: ${name}`,
  remove: (name: string): string => `Прибрати: ${name}`,
} as const;

/** What the file input accepts: the types of `photos.formats` (DEF-IMG-01). */
export const PHOTOS_QUEUE_ACCEPT = PRODUCT_CONFIG.photos.formats.join(',');

/** The classes of the queue's elements, as its template draws them (FE-UI-05). */
export const PHOTOS_QUEUE_PARTS = {
  add: 'flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-border bg-canvas p-4 text-center text-body on-canvas text-text hover:border-text',
  ready: 'flex items-center gap-3 border border-border bg-canvas p-2 on-canvas',
  failed: 'flex items-center gap-3 border border-danger bg-canvas p-2 on-canvas',
} as const;
