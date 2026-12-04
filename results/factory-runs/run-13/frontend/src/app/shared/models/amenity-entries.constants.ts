import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Amenity } from '@shared/api/generated/api-models';
import { AmenityEntry } from './amenity-entry.model';

const BRAND_ICONS = PRODUCT_CONFIG.brand.icons;

/** A key of `domain.roomFeatures`: the closed list of a room's features (DEF-FORM-01). */
export type RoomFeatureKey = (typeof PRODUCT_CONFIG.domain.roomFeatures)[number];

/** The icon and the word of each amenity of a hotel (FE-TEXT-01, FE-CQ-02): each value its own icon, never one check mark. */
export const AMENITY_ENTRIES: Record<Amenity, AmenityEntry> = {
  [Amenity.Wifi]: { icon: BRAND_ICONS['amenity-wifi'].primeIcon, label: 'Wi-Fi' },
  [Amenity.Parking]: { icon: BRAND_ICONS['amenity-parking'].primeIcon, label: 'Паркінг' },
  [Amenity.Breakfast]: { icon: 'room-feature-breakfast', label: 'Сніданок' },
  [Amenity.Restaurant]: { icon: 'amenity-restaurant', label: 'Ресторан' },
  [Amenity.Pool]: { icon: 'amenity-pool', label: 'Басейн' },
  [Amenity.Spa]: { icon: 'amenity-spa', label: 'Спа' },
  [Amenity.Gym]: { icon: 'amenity-gym', label: 'Спортзал' },
  [Amenity.Pets]: { icon: 'amenity-pets', label: 'Можна з тваринами' },
  [Amenity.Transfer]: { icon: 'amenity-transfer', label: 'Трансфер' },
};

/** The icon and the word of each feature of a room. */
export const FEATURE_ENTRIES: Record<RoomFeatureKey, AmenityEntry> = {
  wifi: { icon: BRAND_ICONS['amenity-wifi'].primeIcon, label: 'Wi-Fi' },
  breakfast: { icon: 'room-feature-breakfast', label: 'Сніданок' },
  balcony: { icon: 'room-feature-balcony', label: 'Балкон' },
  'air-conditioning': { icon: 'room-feature-air-conditioning', label: 'Кондиціонер' },
  tv: { icon: BRAND_ICONS['room-feature-tv'].primeIcon, label: 'Телевізор' },
  minibar: { icon: 'room-feature-minibar', label: 'Мінібар' },
  kettle: { icon: 'room-feature-kettle', label: 'Чайник' },
  safe: { icon: BRAND_ICONS['room-feature-safe'].primeIcon, label: 'Сейф' },
  bath: { icon: 'room-feature-bath', label: 'Ванна' },
  shower: { icon: 'room-feature-shower', label: 'Душ' },
  'sea-view': { icon: 'room-feature-sea-view', label: 'Вид на море' },
  'city-view': { icon: BRAND_ICONS['room-feature-city-view'].primeIcon, label: 'Вид на місто' },
  'mountain-view': { icon: 'room-feature-mountain-view', label: 'Вид на гори' },
};
