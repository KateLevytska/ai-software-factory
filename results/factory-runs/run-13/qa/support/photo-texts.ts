/** The photo gallery and the photo viewer of the gallery at /design-system (components.md, F-12's ports). */

/** The «Усі фото · N» chip of each variant that has one, named as the gallery draws it. */
export const GALLERY_CHIPS = [
  { variant: 'default', name: 'Усі фото · 8' },
  { variant: 'two', name: 'Усі фото · 2' },
] as const;

export const VIEWER_NAME = 'Фото';
export const THUMBNAILS_SWITCH = 'Мініатюри';
export const NEXT_PHOTO = 'Наступне фото';
export const VIEWER_COUNTER_START = '2 / 8';
export const VIEWER_COUNTER_AFTER_NEXT = '3 / 8';

/** The two viewers of the gallery, in its order: thumbnails shown, then hidden. */
export enum ViewerIndex {
  ThumbnailsShown = 0,
  ThumbnailsHidden = 1,
}

/** At most how far the next button's right edge lies from the viewer's right edge once thumbnails are hidden (the design's `right-2`, with room for the frame). */
export const NEXT_EDGE_GAP_MAX_PX = 16;

export const PREVIOUS_PHOTO = 'Попереднє фото';
