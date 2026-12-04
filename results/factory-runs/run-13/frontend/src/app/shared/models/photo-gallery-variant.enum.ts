/** The layouts of the hotel's photo gallery (`ht-photo-gallery`): how many photos the hotel has decides which. */
export enum PhotoGalleryVariant {
  /** Three or more photos: one large and two small, the third with «Усі фото». */
  Default = 'default',
  /** Two photos: the second on the upper small place, no third. */
  Two = 'two',
  /** One photo, the full width. */
  One = 'one',
  /** No photo: the brand's default picture alone, not a button. */
  None = 'none',
}
