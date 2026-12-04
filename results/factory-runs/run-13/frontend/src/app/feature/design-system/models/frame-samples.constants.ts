import { BRAND_CONFIG } from '@core/config/brand.config';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toPublicUrl } from '@core/config/to-public-url.util';
import { Photo } from '@shared/api/generated/api-models';
import { BreadcrumbItem } from '@shared/models/breadcrumb-item.model';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { PageVariant } from '@shared/models/page-variant.enum';
import { HOTELS_LABEL, SAMPLE_HOTEL_NAME } from './design-system.constants';

/** Texts of the page frame's samples (FE-TEXT-01), in the language of `identity.locale`. */
export const FRAME_TEXT = {
  header: 'Тут шапка сторінки',
  page: 'Сторінка',
  overPhoto: 'Вміст на фото',
  photoAlt: SAMPLE_HOTEL_NAME,
  defaultPhoto: 'без фото',
  ownPhoto: 'своє фото',
  withPhoto: 'з фото',
} as const;

/** The variants of `ht-page` the gallery draws, in the order of the design. */
export const PAGE_SAMPLES = [PageVariant.Default, PageVariant.Bare] as const;

/** The steps of the breadcrumbs: a hotel's page, and a deeper page (the template's «Готелі / hotel»). */
export const BREADCRUMB_SAMPLES: readonly {
  readonly name: string;
  readonly items: readonly BreadcrumbItem[];
}[] = [
  {
    name: 'two steps',
    items: [{ label: HOTELS_LABEL, link: ['/'] }, { label: SAMPLE_HOTEL_NAME }],
  },
  {
    name: 'three steps',
    items: [
      { label: HOTELS_LABEL, link: ['/'] },
      { label: SAMPLE_HOTEL_NAME, link: ['/'] },
      { label: COMMON_TEXT.rooms },
    ],
  },
];

/** The brand's hero photo (brand.photos → hero-background), as the app serves it. */
const SAMPLE_PHOTO_PATH = toPublicUrl(PRODUCT_CONFIG.brand.photos['hero-background'].file);

/** A photo on this site standing in for the API's renditions, so the gallery needs no API. */
export const PHOTO_SAMPLE: Photo = {
  id: 'sample',
  small: SAMPLE_PHOTO_PATH,
  medium: SAMPLE_PHOTO_PATH,
  large: SAMPLE_PHOTO_PATH,
};

/** The brand's photo a backdrop of its own shows (brand.photos → auth-background). */
export const BACKDROP_OWN_PHOTO = BRAND_CONFIG.authPhotoSrc;
