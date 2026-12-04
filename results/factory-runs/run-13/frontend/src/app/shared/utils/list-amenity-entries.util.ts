import { Amenity } from '@shared/api/generated/api-models';
import { AMENITY_ENTRIES, FEATURE_ENTRIES } from '@shared/models/amenity-entries.constants';
import { AmenityEntry } from '@shared/models/amenity-entry.model';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';

/**
 * What an amenity list draws: a hotel's amenities (the first `shortCount` in the default variant,
 * all as tiles) or a room's features. A feature the product does not know is left out.
 */
export function listAmenityEntries(
  variant: AmenityListVariant,
  values: { readonly amenities: readonly Amenity[]; readonly features: readonly string[] },
  shortCount: number
): AmenityEntry[] {
  if (variant === AmenityListVariant.Features) {
    const known: Readonly<Partial<Record<string, AmenityEntry>>> = FEATURE_ENTRIES;
    return values.features.flatMap(key => known[key] ?? []);
  }
  const entries = values.amenities.map(amenity => AMENITY_ENTRIES[amenity]);
  return variant === AmenityListVariant.Default ? entries.slice(0, shortCount) : entries;
}
