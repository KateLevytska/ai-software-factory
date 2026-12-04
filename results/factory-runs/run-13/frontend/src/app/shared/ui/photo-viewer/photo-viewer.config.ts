/** Settings of `ht-photo-viewer`: what the browser is told of the photo's width and the size of a thumbnail. */
export const PHOTO_VIEWER_CONFIG = {
  /** The photo is at most as wide as the viewer (`max-w-5xl`) and the screen. */
  sizes: '(min-width: 64rem) 64rem, 100vw',
  /** A thumbnail is `w-24`: 96 px. */
  thumbnailSizePx: 96,
} as const;
