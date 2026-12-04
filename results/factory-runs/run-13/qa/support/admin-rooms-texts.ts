import { ADMIN_HOTELS_TEXT } from './admin-hotels-texts.ts';
import { AMENITIES, AmenityVariant, buildSpacedPattern } from './card-texts.ts';
import { pickPluralForm } from './dates.ts';
import { RoomCategory } from './hotels.ts';
import { PRODUCT_CONFIG } from './product.ts';

const PRODUCT_LOCALE = PRODUCT_CONFIG.identity.locale;

/** The words of the admin's rooms page `/admin/hotels/:id/rooms` (docs/design/screens/admin-rooms.md → Text). */
export const ADMIN_ROOMS_TEXT = {
  heading: 'Номери',
  back: 'Готелі',
  add: 'Додати',
  change: 'Змінити',
  remove: 'Видалити',
  emptyTitle: 'Номерів ще немає',
  errorTitle: 'Не вдалося завантажити номери',
  retry: 'Повторити',
  dialogTitle: 'Видалити номер?',
  dialogCancel: 'Скасувати',
  dialogClose: 'Закрити',
  deletedTitle: 'Номер видалено',
  refusedTitle: 'Номер не видалено',
  refusedReason: ADMIN_HOTELS_TEXT.refusedReason,
} as const;

/** The words of the room's form (docs/design/screens/admin-room-form.md → Text and States). */
export const ROOM_FORM_TEXT = {
  newHeading: 'Новий номер',
  changeHeading: 'Змінити номер',
  basics: 'Основне',
  details: 'Опис і зручності',
  photos: 'Фото',
  name: 'Назва номера',
  category: 'Категорія',
  rooms: 'Кількість кімнат',
  guests: 'Скільки гостей',
  area: 'Площа, м²',
  price: 'Ціна за ніч',
  description: 'Короткий опис',
  features: 'Особливості номера',
  addPhotos: 'Додати фото',
  back: 'Назад',
  save: 'Зберегти',
  savedTitle: 'Номер збережено',
  leaveTitle: 'Вийти без збереження?',
  leave: 'Вийти',
  stay: 'Залишитись',
  nameRequired: 'Вкажіть назву номера',
  guestsMin: 'Місткість — щонайменше 1 гість',
  priceMin: 'Вкажіть ціну числом, більшою за нуль',
} as const;

/** The words of a room's category in the list and in the form. */
export const CATEGORY_WORDS: Record<RoomCategory, string> = {
  [RoomCategory.Single]: 'Одномісний',
  [RoomCategory.Double]: 'Двомісний',
  [RoomCategory.Suite]: 'Люкс',
};

/** The route of a room's form, where «Змінити» leads. */
export function buildRoomFormRoute(roomId: string): string {
  return `/admin/rooms/${roomId}`;
}

/** The route of a new room's form. */
export function buildNewRoomRoute(hotelId: string): string {
  return `/admin/hotels/${hotelId}/rooms/new`;
}

/** The head's count of rooms: «1 номер», «3 номери». */
export function buildRoomsTotal(count: number): string {
  return `${count} ${pickPluralForm(count, PRODUCT_LOCALE, { one: 'номер', few: 'номери', many: 'номерів', other: 'номерів' })}`;
}

/** The rooms of a unit as the form's field shows them: «1 кімната», «2 кімнати», «5 кімнат». */
export function buildRoomsFieldText(count: number): string {
  return `${count} ${pickPluralForm(count, PRODUCT_LOCALE, { one: 'кімната', few: 'кімнати', many: 'кімнат', other: 'кімнат' })}`;
}

/** The area as the list and the form show it: «25 м²». */
export function buildAreaText(area: number): string {
  return `${area} м²`;
}

/** A price already formatted by the browser's `Intl` (see `readBrowserPrice`), with the words «за ніч» after it. */
export function buildNightPricePattern(formattedPrice: string): RegExp {
  return buildSpacedValue(`${formattedPrice} за ніч`);
}

/** The counter under the description: «21 / 300». */
export function buildDescriptionCounter(length: number): string {
  return `${length} / ${PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength}`;
}

/** The words of a feature by its key (the list of the gallery, in the order of `domain.roomFeatures`); throws for a key the suite has no words for, so a new feature of the product is noticed. */
export function readFeatureWord(key: string): string {
  const index = PRODUCT_CONFIG.domain.roomFeatures.findIndex(feature => feature === key);
  const word = AMENITIES[AmenityVariant.Features][index];
  if (word === undefined) throw new Error(`no words for the room feature "${key}"`);
  return word;
}

/** A value the page writes with non-breaking spaces, matched whole: any space reads as one, every other character exactly. */
export function buildSpacedValue(text: string): RegExp {
  return new RegExp(`^${buildSpacedPattern(text).source}$`);
}
