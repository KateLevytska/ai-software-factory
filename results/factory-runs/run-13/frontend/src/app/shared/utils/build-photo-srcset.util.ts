import { Photo, PhotoSize } from '@shared/api/generated/api-models';

/**
 * The `srcset` of a photo (DEF-IMG-01): each rendition's address, the smallest first, with its width
 * in pixels (`<origin>/photos/p1/small 480w, …`). The widths are `photos.srcsetWidths`. The photo's
 * paths are the API's own, so each gets the origin they lie on, as an image is fetched by the
 * browser, not by the HTTP client.
 */
export function buildPhotoSrcset(
  photo: Photo,
  widths: Readonly<Record<PhotoSize, number>>,
  origin: string
): string {
  return [PhotoSize.Small, PhotoSize.Medium, PhotoSize.Large]
    .map(size => `${origin}${photo[size]} ${widths[size]}w`)
    .join(', ');
}
