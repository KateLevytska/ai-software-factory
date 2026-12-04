import { Amenity, RoomFeature } from '@shared/api/generated/api-models';

/** How a fact of a closed list is shown: its words and its icon of the brand's set (FE-PRIME-05). */
export interface FactLook {
  readonly label: string;
  readonly icon: string;
}

/** Every amenity in words and with its own icon (BKG-RES-001): the cards, the filter and the page. */
export const AMENITY_LOOK: Readonly<Record<Amenity, FactLook>> = {
  [Amenity.Wifi]: { label: 'Wi-Fi', icon: 'wifi' },
  [Amenity.Parking]: { label: 'Паркінг', icon: 'car' },
  [Amenity.Breakfast]: { label: 'Сніданок', icon: 'sun' },
  [Amenity.Restaurant]: { label: 'Ресторан', icon: 'shop' },
  [Amenity.Pool]: { label: 'Басейн', icon: 'wave-pulse' },
  [Amenity.Spa]: { label: 'Спа', icon: 'sparkles' },
  [Amenity.Gym]: { label: 'Спортзал', icon: 'trophy' },
  [Amenity.Pets]: { label: 'З тваринами', icon: 'heart' },
  [Amenity.Transfer]: { label: 'Трансфер', icon: 'directions' },
};

/** Every room feature in words and with its icon (BKG-RES-001, `domain.roomFeatures`). */
export const ROOM_FEATURE_LOOK: Readonly<Record<RoomFeature, FactLook>> = {
  [RoomFeature.Wifi]: { label: 'Wi-Fi', icon: 'wifi' },
  [RoomFeature.Breakfast]: { label: 'Сніданок', icon: 'sun' },
  [RoomFeature.Balcony]: { label: 'Балкон', icon: 'window-maximize' },
  [RoomFeature.AirConditioning]: { label: 'Кондиціонер', icon: 'sliders-h' },
  [RoomFeature.Tv]: { label: 'Телевізор', icon: 'desktop' },
  [RoomFeature.Minibar]: { label: 'Мінібар', icon: 'box' },
  [RoomFeature.Kettle]: { label: 'Чайник', icon: 'bolt' },
  [RoomFeature.Safe]: { label: 'Сейф', icon: 'lock' },
  [RoomFeature.Bath]: { label: 'Ванна', icon: 'inbox' },
  [RoomFeature.Shower]: { label: 'Душ', icon: 'cloud' },
  [RoomFeature.SeaView]: { label: 'Вид на море', icon: 'compass' },
  [RoomFeature.CityView]: { label: 'Вид на місто', icon: 'building' },
  [RoomFeature.MountainView]: { label: 'Вид на гори', icon: 'map' },
};
