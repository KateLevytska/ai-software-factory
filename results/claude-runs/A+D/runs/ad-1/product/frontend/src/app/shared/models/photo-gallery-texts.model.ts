/** Texts of a photo gallery, from the page's constants (FE-TEXT-01). */
export interface PhotoGalleryTexts {
  /** The button that opens every photo, with the count: "Усі фото · 8". */
  readonly allPhotos: (count: number) => string;
  /** The alt of a photo in the full-screen view: "Forest Lodge, фото 2 з 8". */
  readonly photoAlt: (position: number, count: number) => string;
  /** The accessible name of the full-screen view: "Фото готелю". */
  readonly viewerLabel: string;
  /** The switch of the thumbnails in the full-screen view: "Мініатюри". */
  readonly thumbnails: string;
}
