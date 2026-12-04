import { Amenity } from '@shared/api/generated/api-models';
import { AMENITY_ENTRIES } from '@shared/models/amenity-entries.constants';
import type { SelectOption } from '@shared/models/select-option.model';
import { STAR_WORDS } from '@shared/models/star-words.constants';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { listRange } from '@shared/utils/list-range.util';
import { ADMIN_HOTEL_FORM_CONFIG } from '../admin-hotel-form.config';
import type { HotelFormOptions } from '../models/hotel-form-options.model';

/**
 * The closed lists of the hotel's form (DEF-FORM-01): the countries by their names in the UI's
 * language — the hotel's own country too when it is not among them —, the stars in words, the time
 * zones the server accepts (`Intl.supportedValuesOf('timeZone')`, as on the server; the hotel's own zone
 * too, since another engine may name a zone differently) and the amenities
 * with their icons.
 */
export function buildHotelFormOptions(
  locale: string,
  own: { readonly country: string | null; readonly timeZone: string | null }
): HotelFormOptions {
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  const countryNames = ADMIN_HOTEL_FORM_CONFIG.countryCodes.flatMap(code => names.of(code) ?? []);
  if (own.country && !countryNames.includes(own.country)) countryNames.push(own.country);
  const zones = Intl.supportedValuesOf('timeZone');
  if (own.timeZone && !zones.includes(own.timeZone)) zones.push(own.timeZone);
  const { starsMin, starsMax } = ADMIN_HOTEL_FORM_CONFIG;
  return {
    countries: countryNames
      .sort((first, second) => first.localeCompare(second, locale))
      .map(name => ({ value: name, label: name })),
    stars: listRange(starsMin, starsMax).map(count => ({
      value: String(count),
      label: `${count} ${findPluralNoun(STAR_WORDS, count, locale)}`,
    })),
    timeZones: zones.map(zone => ({ value: zone, label: zone })),
    amenities: Object.values(Amenity).map((amenity): SelectOption => ({
      value: amenity,
      label: AMENITY_ENTRIES[amenity].label,
      icon: AMENITY_ENTRIES[amenity].icon,
    })),
  };
}
