import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { MENU_TEXT } from '@shared/models/menu.constants';

/** Texts of `ht-photo-viewer` (FE-TEXT-01), in the language of `identity.locale`. */
export const PHOTO_VIEWER_TEXT = {
  dialog: COMMON_TEXT.photos,
  previous: 'Попереднє фото',
  next: 'Наступне фото',
  close: MENU_TEXT.close,
  thumbnails: 'Мініатюри',
  photo: (position: number): string => `Фото ${position}`,
  position: (position: number, count: number): string => `${position} / ${count}`,
} as const;

const OUTLINE = 'focus-visible:outline-2 focus-visible:outline-focus';
const OVERLAY_BUTTON = `grid size-control place-items-center bg-scrim/70 on-scrim hover:bg-scrim ${OUTLINE}`;

/** The classes of the template's elements, as the design draws them once (FE-UI-05). */
export const PHOTO_VIEWER_PARTS = {
  /** Over the page when open, drawn where it is when `inFlow`; closed it has no box. */
  hostOverlay: 'fixed inset-0 z-50 grid',
  hostFlow: 'contents',
  mask: 'flex items-center justify-center bg-scrim/90 p-4 on-scrim',
  root: 'relative flex h-[30rem] w-full max-w-5xl items-center justify-center overflow-hidden bg-scrim',
  content:
    'flex size-full items-center justify-center [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain',
  previous: `absolute top-1/2 left-2 -translate-y-1/2 ${OVERLAY_BUTTON}`,
  next: `absolute top-1/2 right-28 -translate-y-1/2 ${OVERLAY_BUTTON} max-sm:hidden`,
  /** Once the thumbnails are hidden (or there are none) «Наступне фото» returns to the screen's edge. */
  nextAtEdge: `absolute top-1/2 right-2 -translate-y-1/2 ${OVERLAY_BUTTON} max-sm:hidden`,
  close: `absolute top-2 left-2 ${OVERLAY_BUTTON}`,
  position: 'absolute bottom-2 left-2 bg-scrim/70 px-3 py-1 text-body-sm on-scrim',
  switch: `absolute top-2 right-2 z-10 scrim-chip on-scrim ${OUTLINE}`,
  thumbnails:
    'absolute inset-y-0 right-0 flex w-24 flex-col gap-2 overflow-auto bg-scrim/70 p-2 pt-14',
  thumbnail: `block w-full border-2 border-transparent ${OUTLINE} aria-[current=true]:border-primary`,
  thumbnailImage: 'aspect-square w-full object-cover',
} as const;
