// Demo hotels and rooms of a fresh installation (`npm run setup` with SEED_DEMO_DATA=1).
import { Amenity } from '../src/core/hotel.ts';

const KYIV = 'Europe/Kyiv';

export const DEMO_HOTELS = [
  {
    name: 'YourChoice Kyiv Center',
    city: 'Київ',
    country: 'Україна',
    stars: 5,
    description:
      'Готель у самому центрі Києва, за кілька хвилин пішки від Хрещатика. Тихі номери, ресторан авторської кухні та спа на останньому поверсі.',
    amenities: [Amenity.Wifi, Amenity.Breakfast, Amenity.Restaurant, Amenity.Gym, Amenity.Spa],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@50.4501,30.5234,16z',
    latitude: 50.4501,
    longitude: 30.5234,
  },
  {
    name: 'YourChoice Podil',
    city: 'Київ',
    country: 'Україна',
    stars: 4,
    description:
      'Затишний готель на Подолі поруч із Контрактовою площею та Андріївським узвозом. Паркінг для гостей і сніданок щоранку.',
    amenities: [Amenity.Wifi, Amenity.Breakfast, Amenity.Parking],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@50.4655,30.5166,16z',
    latitude: 50.4655,
    longitude: 30.5166,
  },
  {
    name: 'YourChoice Lviv Old Town',
    city: 'Львів',
    country: 'Україна',
    stars: 4,
    description:
      'Відреставрована кам’яниця в старому місті Львова. Кав’ярня на першому поверсі, номери з видом на дахи, гостям із тваринами раді.',
    amenities: [Amenity.Wifi, Amenity.Breakfast, Amenity.Restaurant, Amenity.Pets],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@49.8419,24.0315,16z',
    latitude: 49.8419,
    longitude: 24.0315,
  },
  {
    name: 'YourChoice Odesa Seaside',
    city: 'Одеса',
    country: 'Україна',
    stars: 5,
    description:
      'Готель на першій лінії біля моря з басейном, спа і трансфером з вокзалу. Номери з балконами та видом на море.',
    amenities: [Amenity.Wifi, Amenity.Pool, Amenity.Spa, Amenity.Breakfast, Amenity.Transfer],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@46.4825,30.7233,16z',
    latitude: 46.4825,
    longitude: 30.7233,
  },
  {
    name: 'YourChoice Kharkiv',
    city: 'Харків',
    country: 'Україна',
    stars: 3,
    description:
      'Сучасний готель для ділових поїздок біля центру Харкова: швидкий Wi-Fi, паркінг і робочі місця в кожному номері.',
    amenities: [Amenity.Wifi, Amenity.Parking],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@49.9935,36.2304,16z',
    latitude: 49.9935,
    longitude: 36.2304,
  },
  {
    name: 'YourChoice Carpathians',
    city: 'Яремче',
    country: 'Україна',
    stars: 4,
    description:
      'Дерев’яний готель серед смерекового лісу в Карпатах. Спа з чаном, сніданки з місцевих продуктів, гірські маршрути від дверей.',
    amenities: [Amenity.Wifi, Amenity.Breakfast, Amenity.Spa, Amenity.Parking, Amenity.Pets],
    time_zone: KYIV,
    map_link: 'https://www.google.com/maps/@48.4583,24.5536,16z',
    latitude: 48.4583,
    longitude: 24.5536,
  },
];

/** The rooms of every demo hotel; a hotel further down the list costs a little more. */
export const DEMO_ROOMS = [
  {
    name: 'Стандарт 101',
    category: 'Стандарт',
    rooms: 1,
    capacity: 2,
    size_m2: 22,
    features: ['wifi', 'tv', 'shower', 'kettle'],
    description: 'Світлий номер із двоспальним ліжком і робочим столом.',
    basePrice: 2200,
  },
  {
    name: 'Покращений 205',
    category: 'Покращений',
    rooms: 1,
    capacity: 3,
    size_m2: 30,
    features: ['wifi', 'tv', 'bath', 'minibar', 'city-view', 'air-conditioning'],
    description: 'Просторий номер із диваном для третього гостя та видом на місто.',
    basePrice: 3100,
  },
  {
    name: 'Сімейний люкс 310',
    category: 'Люкс',
    rooms: 2,
    capacity: 4,
    size_m2: 48,
    features: ['wifi', 'tv', 'bath', 'balcony', 'safe', 'minibar', 'breakfast'],
    description: 'Дві кімнати, балкон і сніданок для всієї родини.',
    basePrice: 4800,
  },
];
