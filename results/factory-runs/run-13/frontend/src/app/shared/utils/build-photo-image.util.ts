import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Photo } from '@shared/api/generated/api-models';
import { PhotoImage } from '@shared/models/photo-image.model';
import { buildPhotoSrcset } from './build-photo-srcset.util';

/** The image of a photo as the API gives it (DEF-IMG-01): its large rendition as the source and the three as the `srcset`, read from `origin`. */
export function buildPhotoImage(photo: Photo, origin: string, sizes: string): PhotoImage {
  return {
    src: `${origin}${photo.large}`,
    srcset: buildPhotoSrcset(photo, PRODUCT_CONFIG.photos.srcsetWidths, origin),
    sizes,
  };
}
