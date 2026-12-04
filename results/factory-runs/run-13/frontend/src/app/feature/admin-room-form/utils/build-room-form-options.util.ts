import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RoomCategory } from '@shared/api/generated/api-models';
import { FEATURE_ENTRIES } from '@shared/models/amenity-entries.constants';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import type { RoomFormOptions } from '../models/room-form-options.model';

/** The closed lists of the room's form (DEF-FORM-01): the categories in words and the features of `domain.roomFeatures` with their icons. */
export function buildRoomFormOptions(): RoomFormOptions {
  return {
    categories: Object.values(RoomCategory).map(category => ({
      value: category,
      label: CATEGORY_TEXT[category],
    })),
    features: PRODUCT_CONFIG.domain.roomFeatures.map(feature => ({
      value: feature,
      label: FEATURE_ENTRIES[feature].label,
      icon: FEATURE_ENTRIES[feature].icon,
    })),
  };
}
