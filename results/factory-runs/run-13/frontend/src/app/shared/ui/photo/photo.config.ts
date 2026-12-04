/** Settings of `ht-photo`: the place's size, its default picture and what a screen tells the browser of its width. */
export const PHOTO_CONFIG = {
  /** The place is 4:3; its size is set so the page does not jump while the file loads (DEF-IMG-01). */
  inlineSizePx: 400,
  blockSizePx: 300,
  /** The brand's default picture: no photo, or a file that does not load (DEF-UI-11). */
  placeholder: '/brand/placeholder.svg',
  /** The width the place takes unless the screen says otherwise (the `sizes` of the image). */
  sizes: '100vw',
} as const;
