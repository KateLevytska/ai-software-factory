import { GallerySection } from './design-system-texts.ts';
import { NEXT_PHOTO, PREVIOUS_PHOTO, THUMBNAILS_SWITCH } from './photo-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';

const BYTES_IN_KILOBYTE = 1024;
const BYTES_IN_MEGABYTE = BYTES_IN_KILOBYTE * BYTES_IN_KILOBYTE;

/** The states each photo section of /design-system draws (components.md, «Photos»), in the gallery's order. */
export enum ViewerState {
  ThumbnailsShown = 'мініатюри показано',
  ThumbnailsHidden = 'мініатюри сховано',
}

export enum GalleryVariant {
  Default = 'default',
  Two = 'two',
  One = 'one',
  None = 'none',
}

enum QueueState {
  WithPhotos = 'з фото',
  Empty = 'empty',
}

export const PHOTO_SECTION_STATES = [
  { section: GallerySection.PhotoViewer, states: Object.values(ViewerState) },
  { section: GallerySection.PhotoGallery, states: Object.values(GalleryVariant) },
  { section: GallerySection.PhotosQueue, states: Object.values(QueueState) },
];

/** The viewer: its dialog, its controls and its counter («2 / 8»). */
export const VIEWER_PREVIOUS = PREVIOUS_PHOTO;
export const VIEWER_NEXT = NEXT_PHOTO;
export const VIEWER_CLOSE = 'Закрити';
export const VIEWER_THUMBNAILS_SWITCH = THUMBNAILS_SWITCH;
export const VIEWER_COUNTER = /^\d+ \/ \d+$/;
/** The photos the gallery's samples hold: the viewer samples and the default gallery have eight. */
export const SAMPLE_PHOTO_COUNT = 8;
/** The photo the viewer samples show first. */
export const VIEWER_SAMPLE_POSITION = 2;

/** The gallery's places: «Відкрити фото N» and the chip «Усі фото · N». */
export function buildOpenPhotoName(position: number): string {
  return `Відкрити фото ${position}`;
}

export function buildAllPhotosName(count: number): string {
  return `Усі фото · ${count}`;
}

export function buildThumbnailName(position: number): string {
  return `Фото ${position}`;
}

export function buildCounterText(position: number, count: number): string {
  return `${position} / ${count}`;
}

/** The queue: its add control, its rows, their buttons and texts (components.md, «ht-photos-queue»). */
export const QUEUE_ADD_NAME = 'Додати фото';
export const QUEUE_ACCEPT_HINT = 'JPG, PNG або WebP';
export const QUEUE_PROGRESS_NAME = 'Завантаження';
export const QUEUE_EMPTY_HINT = 'Фото ще немає: на сторінці буде зображення за замовчуванням.';
export const QUEUE_MAIN_WORD = 'Головне';

export function buildQueueLimitText(): string {
  return `до ${PRODUCT_CONFIG.photos.maxUploadBytes / BYTES_IN_MEGABYTE} МБ`;
}

export function buildQueueErrorText(): string {
  return `Фото до ${PRODUCT_CONFIG.photos.maxUploadBytes / BYTES_IN_MEGABYTE} МБ — оберіть менше або зменште його`;
}

export function buildMoveUpName(fileName: string): string {
  return `Вище: ${fileName}`;
}

export function buildMoveDownName(fileName: string): string {
  return `Нижче: ${fileName}`;
}

export function buildRemoveName(fileName: string): string {
  return `Прибрати: ${fileName}`;
}

/** What every remove button's name starts with. */
export const REMOVE_PREFIX = /^Прибрати: /;

/** The three rows of the sample with photos: the main one, one uploading, one refused. */
export const QUEUE_ROWS = {
  main: { name: 'room-1.webp', size: '184 КБ' },
  uploading: { name: 'room-2.jpg', progress: '60' },
  failed: { name: 'big.png' },
} as const;
