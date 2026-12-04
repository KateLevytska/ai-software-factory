/** Texts of `ht-photo-gallery` (FE-TEXT-01), in the language of `identity.locale`. */
export const PHOTO_GALLERY_TEXT = {
  open: (position: number): string => `Відкрити фото ${position}`,
  allPhotos: (count: number): string => `Усі фото · ${count}`,
} as const;

/** The classes of the boxes the templates of the variants draw (FE-UI-05). */
export const PHOTO_GALLERY_PARTS = {
  mosaic: 'grid grid-cols-2 gap-2 lg:h-[28rem] lg:grid-cols-[2fr_1fr] lg:grid-rows-2',
  single: 'relative h-72 overflow-hidden lg:h-[28rem]',
  /** The box that holds a photo's button and the «Усі фото» chip over it. */
  lastPlace: 'relative min-h-0 overflow-hidden',
  secondPlace: 'relative col-span-2 min-h-0 overflow-hidden lg:col-span-1',
} as const;

/** The classes of the button of each photo's place, as each template draws it. */
export const PHOTO_GALLERY_BUTTONS = {
  /** The large place: the full width on phones, the left two rows from `lg`. */
  large:
    'col-span-2 block min-h-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:col-span-1 lg:row-span-2',
  /** The upper small place of the three-photo layout. */
  small:
    'block min-h-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  /** A place that fills its box. */
  fill: 'block size-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
} as const;
