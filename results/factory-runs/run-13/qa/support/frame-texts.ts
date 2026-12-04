import { GallerySection } from './design-system-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The two variants of the page sample. */
export enum PageState {
  Default = 'default',
  Bare = 'bare',
}

/** The page-frame sections of the gallery at /design-system and the states each draws (components.md, «Page frame»), in the gallery's order. */
export const FRAME_STATES = [
  { section: GallerySection.Footer, states: ['default'] },
  { section: GallerySection.Page, states: [PageState.Default, PageState.Bare] },
  { section: GallerySection.PhotoBackdrop, states: ['без фото', 'своє фото'] },
  { section: GallerySection.Breadcrumbs, states: ['two steps', 'three steps'] },
  { section: GallerySection.Photo, states: ['з фото', 'без фото'] },
];
/** The gallery's page samples: the words of the header slot and of the page's content. */
export const PAGE_HEADER_SAMPLE = 'Тут шапка сторінки';
export const PAGE_CONTENT_SAMPLE = 'Сторінка';

/** The backdrop samples' content, and the photo the backdrop shows when none is passed. */
export const BACKDROP_CONTENT = 'Вміст на фото';
export const BACKDROP_DEFAULT_PHOTO = /\/brand\/resource-background\./;
export const BACKDROP_BLUR = `blur(${PRODUCT_CONFIG.brand.backdropBlurPx}px)`;
export const NO_FILTER = 'none';

/** The breadcrumbs' navigation name, its steps and the sample's hotel. */
export const BREADCRUMBS_LABEL = 'Навігація сторінкою';
export const CRUMB_HOTELS = 'Готелі';
export const CRUMB_HOTEL = 'Forest Lodge';
export const CRUMB_ROOMS = 'Номери';

/** The photo samples' alt text, the size they set and the picture a missing or broken photo shows. */
export const PHOTO_ALT = 'Forest Lodge';
export const PHOTO_SAMPLE_SIZE = { width: 400, height: 300 };
const ASPECT_WIDTH = 4;
const ASPECT_HEIGHT = 3;
export const PHOTO_ASPECT_RATIO = ASPECT_WIDTH / ASPECT_HEIGHT;
export const PHOTO_RATIO_TOLERANCE = 0.02;
export const PLACEHOLDER_PATH = '/brand/placeholder.svg';
export const PLACEHOLDER_SRC = /\/brand\/placeholder\.svg$/;
/** The file the «з фото» sample shows: the test makes it fail to load. */
export const PHOTO_SAMPLE_FILE = '**/brand/hero-background.webp';

/** The widths of the photo's `srcset`, small to large, from the product's variables. */
export const SRCSET_WIDTHS = [
  PRODUCT_CONFIG.photos.srcsetWidths.small,
  PRODUCT_CONFIG.photos.srcsetWidths.medium,
  PRODUCT_CONFIG.photos.srcsetWidths.large,
];

/** The width descriptors (`480w`) a `srcset` lists, as numbers, in its order. */
export function readSrcsetWidths(srcset: string): number[] {
  return [...srcset.matchAll(/\s(\d+)w(?:,|$)/g)].map(match => Number(match[1]));
}
