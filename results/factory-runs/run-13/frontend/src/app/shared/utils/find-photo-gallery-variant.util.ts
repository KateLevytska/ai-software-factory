import { PHOTO_GALLERY_CONFIG } from '../config/photo-gallery.config';
import { PhotoGalleryVariant } from '../models/photo-gallery-variant.enum';

/** The layout of the hotel's photo gallery for this many photos (three or more, two, one, none). */
export function findPhotoGalleryVariant(count: number): PhotoGalleryVariant {
  if (count >= PHOTO_GALLERY_CONFIG.mosaicPhotos) return PhotoGalleryVariant.Default;
  if (count === 2) return PhotoGalleryVariant.Two;
  return count === 1 ? PhotoGalleryVariant.One : PhotoGalleryVariant.None;
}
