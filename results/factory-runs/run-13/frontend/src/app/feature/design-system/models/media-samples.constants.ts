import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Photo } from '@shared/api/generated/api-models';
import { PhotoGalleryVariant } from '@shared/models/photo-gallery-variant.enum';
import { PhotoQueueItem } from '@shared/models/photo-queue-item.model';
import { formatFileSize } from '@shared/utils/format-file-size.util';
import { listRange } from '@shared/utils/list-range.util';

/** The words of the photo components' samples (FE-TEXT-01), in the language of `identity.locale`. */
export const MEDIA_SAMPLE_TEXT = {
  thumbnailsShown: 'мініатюри показано',
  thumbnailsHidden: 'мініатюри сховано',
  queue: 'з фото',
  queueEmpty: 'empty',
  tooBig: (limit: string): string => `Фото до ${limit} — оберіть менше або зменште його`,
} as const;

/** The photos of the site's samples (`public/samples/cards`) the gallery cycles through. */
const SAMPLE_FILES = 4;
const SAMPLE_PHOTOS = 8;
/** The sample the viewer opens at: the template shows «2 / 8». */
export const VIEWER_SAMPLE_INDEX = 1;
const KILOBYTE = 1024;
const SAMPLE_FILE_KILOBYTES = 184;
const SAMPLE_PROGRESS = 60;

function buildSamplePhoto(position: number): Photo {
  const path = `/samples/cards/card-${((position - 1) % SAMPLE_FILES) + 1}.webp`;
  return { id: `sample-${position}`, small: path, medium: path, large: path };
}

/** Photos on this site standing in for the API's renditions, so the gallery needs no API. */
export const MEDIA_SAMPLE_PHOTOS: readonly Photo[] = listRange(1, SAMPLE_PHOTOS).map(
  buildSamplePhoto
);

/** The layouts of `ht-photo-gallery` with the photos each shows, as the design draws them. */
export const PHOTO_GALLERY_SAMPLES: readonly {
  readonly variant: PhotoGalleryVariant;
  readonly photos: readonly Photo[];
}[] = [
  { variant: PhotoGalleryVariant.Default, photos: MEDIA_SAMPLE_PHOTOS },
  { variant: PhotoGalleryVariant.Two, photos: MEDIA_SAMPLE_PHOTOS.slice(0, 2) },
  { variant: PhotoGalleryVariant.One, photos: MEDIA_SAMPLE_PHOTOS.slice(0, 1) },
  { variant: PhotoGalleryVariant.None, photos: [] },
];

/** The queue as the design draws it: a saved photo (the main one), one on its way and one refused. */
export const PHOTOS_QUEUE_SAMPLE_ITEMS: readonly PhotoQueueItem[] = [
  {
    id: 'ready',
    name: 'room-1.webp',
    sizeBytes: SAMPLE_FILE_KILOBYTES * KILOBYTE,
    previewUrl: '/samples/cards/card-1.webp',
  },
  {
    id: 'uploading',
    name: 'room-2.jpg',
    sizeBytes: SAMPLE_FILE_KILOBYTES * KILOBYTE,
    previewUrl: '/samples/cards/card-2.webp',
    progress: SAMPLE_PROGRESS,
  },
  {
    id: 'failed',
    name: 'big.png',
    sizeBytes: PRODUCT_CONFIG.photos.maxUploadBytes + KILOBYTE,
    previewUrl: '/samples/cards/card-3.webp',
    error: MEDIA_SAMPLE_TEXT.tooBig(
      formatFileSize(PRODUCT_CONFIG.photos.maxUploadBytes, PRODUCT_CONFIG.identity.locale)
    ),
  },
];
