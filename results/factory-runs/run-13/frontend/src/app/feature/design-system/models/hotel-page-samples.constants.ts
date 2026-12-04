import { environment } from '@env/environment';
import type { GeoPoint } from '@shared/api/generated/api-models';
import type { BreadcrumbItem } from '@shared/models/breadcrumb-item.model';
import { CARD_SAMPLE_LINK } from './card-samples.constants';
import { HOTELS_LABEL, SAMPLE_HOTEL_NAME } from './design-system.constants';

/** The samples of the hotel page's components (FE-TEXT-01), in the language of `identity.locale`: how the template's variables read (DEF-DS-06). */
export const HOTEL_PAGE_SAMPLE_TEXT = {
  description: 'Затишний готель біля лісу, з видом на гори та сніданком щоранку.',
  withScore: 'з оцінкою',
  withoutScore: 'без оцінки',
  found: 'Тут показують знайдені номери або стан пошуку.',
} as const;

/** The way back of the hotel header: the list, then the hotel itself. */
export const HOTEL_PAGE_SAMPLE_CRUMBS: readonly BreadcrumbItem[] = [
  { label: HOTELS_LABEL, link: CARD_SAMPLE_LINK },
  { label: SAMPLE_HOTEL_NAME },
];

/** The hotel's place on the map: the link the admin pasted and the coordinates read from it. */
export const HOTEL_PAGE_SAMPLE_MAP: { readonly link: string; readonly location: GeoPoint } = {
  link: `${environment.mapsUrl}/place/forest-lodge`,
  location: { latitude: 48.45, longitude: 24.57 },
};
