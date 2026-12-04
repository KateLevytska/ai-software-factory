/** The amounts the gallery's cards show: a hotel's «від», a room's night and its 3 nights, a booking's total. */
export const HOTEL_PRICE_AMOUNT = 3200;
export const ROOM_NIGHT_AMOUNT = 3200;
export const ROOM_STAY_AMOUNT = 9600;

/** A pattern for a text the page writes with non-breaking spaces: any space reads as one, every other character exactly. */
export function buildSpacedPattern(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(escaped.replace(/\s/g, '\\s'));
}

/** What a hotel card writes for the price of a night: «від <price> / ніч». */
export function buildHotelPricePattern(price: string): RegExp {
  return buildSpacedPattern(`від ${price} / ніч`);
}

/** What a room card writes for the price of a night: «<price> / ніч». */
export function buildRoomNightPattern(price: string): RegExp {
  return buildSpacedPattern(`${price} / ніч`);
}

/** What a room card writes for the price of its stay: «<price> за 3 ночі». */
export function buildRoomStayPattern(price: string): RegExp {
  return buildSpacedPattern(`${price} за 3 ночі`);
}

/** The sections of the gallery at /design-system that F-08 adds: one per card component, named as its tag. */
export enum CardSection {
  Card = 'ht-card',
  Score = 'ht-score',
  AmenityList = 'ht-amenity-list',
  HotelCard = 'ht-hotel-card',
  RoomCard = 'ht-room-card',
  BookingCard = 'ht-booking-card',
}

/** The variants of ht-card, named as the gallery names them, and the content each holds. */
export const CARD_VARIANTS = ['default', 'glass'] as const;
export const CARD_CONTENT = 'Вміст картки';

/** The score in each variant, as the gallery samples it (components.md: the number, its word, the reviews; compact: the number). */
export const SCORE_DEFAULT_TEXT = '4,6 Чудово · 128 відгуків';
export const SCORE_COMPACT_TEXT = '4,6';
export const SCORE_WORD = 'Чудово';

/** The amenities each variant of ht-amenity-list shows, in the gallery's order. */
export enum AmenityVariant {
  Default = 'default',
  Tiles = 'tiles',
  Features = 'features',
}

export const AMENITIES: Readonly<Record<AmenityVariant, readonly string[]>> = {
  [AmenityVariant.Default]: ['Wi-Fi', 'Паркінг'],
  [AmenityVariant.Tiles]: [
    'Wi-Fi',
    'Паркінг',
    'Сніданок',
    'Ресторан',
    'Басейн',
    'Спа',
    'Спортзал',
    'Можна з тваринами',
    'Трансфер',
  ],
  [AmenityVariant.Features]: [
    'Wi-Fi',
    'Сніданок',
    'Балкон',
    'Кондиціонер',
    'Телевізор',
    'Мінібар',
    'Чайник',
    'Сейф',
    'Ванна',
    'Душ',
    'Вид на море',
    'Вид на місто',
    'Вид на гори',
  ],
};

/** The four hotel cards of the gallery, in its order. */
export enum HotelCardSample {
  WithScore,
  WithoutScore,
  PhotoWithPhoto,
  PhotoWithoutPhoto,
}

export const HOTEL_SAMPLE_VARIANT_HEADINGS = [
  'з оцінкою',
  'без оцінки',
  'photo, з фото',
  'photo, без фото',
] as const;

export const HOTEL_NAME = 'Forest Lodge';
export const HOTEL_STARS_WORDS = '4 зірки';
export const HOTEL_PLACE = 'Яремче, Україна';
export const HOTEL_CITY = 'Яремче';
export const HOTEL_FREE_ROOMS = '5 вільних номерів сьогодні';
export const HOTEL_ACTION = 'Переглянути';
export const HOTEL_ARROW_LINK = `Відкрити готель ${HOTEL_NAME}`;
export const HOTEL_ARROW_LINK_LABEL = 'Відкрити готель';
export const PLACEHOLDER_PICTURE = /\/brand\/placeholder\.svg$/;

/** The room card of the gallery (components.md: photo, name, category, facts, features, price per night and for the stay, an action). */
export const ROOM_NAME = 'Стандарт з видом на ліс';
export const ROOM_CATEGORY = 'Двомісний';
export const ROOM_FACTS = '1 кімната · 2 гості · 22 м²';
export const ROOM_ACTION = 'Забронювати';

/** The booking cards of the gallery: the customer's and the front desk's. */
export enum BookingCardSample {
  Customer,
  Desk,
}

export const BOOKING_STATE = 'Очікує підтвердження';
export const BOOKING_DATES = '10 гру – 13 гру';
export const BOOKING_CARD_NIGHTS = '3 ночі';
export const BOOKING_GUESTS = '2 гості';
export const BOOKING_PLACE = 'Яремче';
export const BOOKING_ACTION = 'Деталі';
export const DESK_ROOM = 'Стандарт 101';
export const DESK_CUSTOMER = 'Клієнт Олена Іваненко';
export const DESK_PHONE = '+380671234567';
export const DESK_ACTION = 'Підтвердити';

/** An action sits at the bottom of its card: no more than the card's own padding lies under it. */
export const ACTION_BOTTOM_GAP_MAX_PX = 24;

/** What an action of a card is: a link to another page or a button that acts. */
export enum ActionKind {
  Link,
  Button,
}

/** Every card of the gallery's sections, with the action it carries: where a test looks for its place in the card. */
export interface CardAction {
  readonly section: CardSection;
  readonly index: number;
  readonly sample: string;
  readonly kind: ActionKind;
  readonly name: string;
}

export const CARD_ACTIONS: readonly CardAction[] = [
  {
    section: CardSection.HotelCard,
    index: HotelCardSample.WithScore,
    sample: 'list card with a score',
    kind: ActionKind.Link,
    name: HOTEL_ACTION,
  },
  {
    section: CardSection.HotelCard,
    index: HotelCardSample.WithoutScore,
    sample: 'list card without a score',
    kind: ActionKind.Link,
    name: HOTEL_ACTION,
  },
  {
    section: CardSection.HotelCard,
    index: HotelCardSample.PhotoWithPhoto,
    sample: 'photo card with a photo',
    kind: ActionKind.Link,
    name: HOTEL_ARROW_LINK,
  },
  {
    section: CardSection.HotelCard,
    index: HotelCardSample.PhotoWithoutPhoto,
    sample: 'photo card without a photo',
    kind: ActionKind.Link,
    name: HOTEL_ARROW_LINK,
  },
  {
    section: CardSection.RoomCard,
    index: 0,
    sample: 'room card',
    kind: ActionKind.Button,
    name: ROOM_ACTION,
  },
  {
    section: CardSection.BookingCard,
    index: BookingCardSample.Customer,
    sample: 'customer booking card',
    kind: ActionKind.Link,
    name: BOOKING_ACTION,
  },
  {
    section: CardSection.BookingCard,
    index: BookingCardSample.Desk,
    sample: 'desk booking card',
    kind: ActionKind.Button,
    name: DESK_ACTION,
  },
];
