import { PRODUCT_CONFIG } from './product.ts';

/** The words of the admin's hotels page `/admin/hotels` (docs/design/screens/admin-hotels.md → Text). */
export const ADMIN_HOTELS_TEXT = {
  heading: 'Готелі й номери',
  add: 'Додати',
  rooms: 'Номери',
  change: 'Змінити',
  remove: 'Видалити',
  pagerName: 'Сторінки',
  pagerNext: 'Наступна сторінка',
  pagerPrevious: 'Попередня сторінка',
  loading: 'Завантаження готелів',
  emptyTitle: 'Готелів ще немає',
  errorTitle: 'Не вдалося завантажити готелі',
  retry: 'Повторити',
  dialogTitle: 'Видалити готель?',
  dialogCancel: 'Скасувати',
  dialogClose: 'Закрити',
  deletedTitle: 'Готель видалено',
  refusedTitle: 'Готель не видалено',
  refusedReason: 'є бронювання, що ще не завершилися',
} as const;

/** The address of the API's list of hotels, which the page reads. */
export const ADMIN_HOTELS_LIST_PATH = '/admin/hotels';

/** The route «Додати» leads to (docs/design/screens/admin-hotels.md → Links). */
export const ADMIN_HOTELS_NEW_ROUTE = '/admin/hotels/new';

/** The route of a hotel's form, where «Змінити» leads. */
export function buildHotelFormRoute(hotelId: string): string {
  return `/admin/hotels/${hotelId}`;
}

/** The route of a hotel's rooms, where «Номери» leads. */
export function buildHotelRoomsRoute(hotelId: string): string {
  return `${buildHotelFormRoute(hotelId)}/rooms`;
}

/** The three forms of a noun by the plural category of `identity.locale`: «1 готель», «2 готелі», «5 готелів». */
interface Forms {
  one: string;
  few: string;
  many: string;
}

function buildCounted(count: number, forms: Forms): string {
  const category = new Intl.PluralRules(PRODUCT_CONFIG.identity.locale).select(count);
  const byCategory: Record<string, string> = { one: forms.one, few: forms.few };
  return `${count} ${byCategory[category] ?? forms.many}`;
}

/** The head's count of hotels. */
export function buildHotelsCount(count: number): string {
  return buildCounted(count, { one: 'готель', few: 'готелі', many: 'готелів' });
}

/** A row's number of rooms. */
export function buildRoomsCount(count: number): string {
  return buildCounted(count, { one: 'номер', few: 'номери', many: 'номерів' });
}

/** A row's stars. */
export function buildStarsCount(count: number): string {
  return buildCounted(count, { one: 'зірка', few: 'зірки', many: 'зірок' });
}
