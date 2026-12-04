import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SelectOption } from '@shared/models/select-option.model';
import { StayRange } from '@shared/models/stay-range.model';
import { Amenity, RoomCategory } from '@shared/api/generated/api-models';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import { AMENITY_ENTRIES } from '@shared/models/amenity-entries.constants';
import { fromIsoDate } from '@shared/utils/from-iso-date.util';
import { HOTELS_LABEL, SAMPLE_CATEGORY, SAMPLE_CITY } from './design-system.constants';

const BRAND_ICONS = PRODUCT_CONFIG.brand.icons;
const SAMPLE_STAY: StayRange = { checkIn: '2026-12-10', checkOut: '2026-12-13' };
/** The first day of the sample's month that the calendar offers: the days before it are never chosen, struck through as the template draws day 1. */
const FIRST_OFFERED_DAY = 2;
const SAMPLE_MONTH_START = fromIsoDate(SAMPLE_STAY.checkIn);
const REQUIRED_ERROR = { kind: 'required', message: 'Оберіть значення зі списку' };

/** The samples of the select, the multiselect and the date range: their words, a value and the error of the error state (the design's templates). */
export const CHOICE_SAMPLES = {
  select: {
    label: COMMON_TEXT.category,
    options: [
      { value: 'single', label: CATEGORY_TEXT[RoomCategory.Single] },
      { value: 'double', label: SAMPLE_CATEGORY },
      { value: 'suite', label: CATEGORY_TEXT[RoomCategory.Suite] },
    ] satisfies readonly SelectOption[],
    value: 'double',
    errors: [REQUIRED_ERROR],
  },
  search: {
    label: COMMON_TEXT.destination,
    searchLabel: 'Пошук міста або готелю',
    options: [
      {
        value: 'yaremche',
        label: SAMPLE_CITY,
        icon: BRAND_ICONS['place-on-the-map'].primeIcon,
        group: COMMON_TEXT.cities,
      },
      {
        value: 'lviv',
        label: 'Львів',
        icon: BRAND_ICONS['place-on-the-map'].primeIcon,
        group: COMMON_TEXT.cities,
      },
      {
        value: 'forest-lodge',
        label: 'Forest Lodge · Яремче',
        icon: BRAND_ICONS.hotels.primeIcon,
        group: HOTELS_LABEL,
      },
      {
        value: 'city-garden',
        label: 'City Garden · Львів',
        icon: BRAND_ICONS.hotels.primeIcon,
        group: HOTELS_LABEL,
      },
    ] satisfies readonly SelectOption[],
  },
  searchEmpty: {
    label: COMMON_TEXT.destination,
    searchLabel: 'Пошук міста або готелю',
    options: [] satisfies readonly SelectOption[],
  },
  searchPlain: {
    label: COMMON_TEXT.timeZone,
    searchLabel: COMMON_TEXT.timeZoneSearch,
    options: [
      { value: 'Europe/Berlin', label: 'Europe/Berlin' },
      { value: 'Europe/Kyiv', label: 'Europe/Kyiv' },
      { value: 'Europe/London', label: 'Europe/London' },
    ] satisfies readonly SelectOption[],
  },
  multiselect: {
    label: COMMON_TEXT.amenities,
    options: [
      { value: 'wifi', label: 'Wi-Fi', icon: BRAND_ICONS['amenity-wifi'].primeIcon },
      {
        value: 'parking',
        label: AMENITY_ENTRIES[Amenity.Parking].label,
        icon: BRAND_ICONS['amenity-parking'].primeIcon,
      },
      { value: 'pool', label: AMENITY_ENTRIES[Amenity.Pool].label, icon: 'amenity-pool' },
    ] satisfies readonly SelectOption[],
    value: ['wifi', 'parking'] as string[],
    errors: [REQUIRED_ERROR],
  },
  dateRange: {
    label: 'Дати проживання',
    value: SAMPLE_STAY,
    /** The earliest day the open sample offers, derived from the sample stay so it follows it. */
    minDate: new Date(
      SAMPLE_MONTH_START.getFullYear(),
      SAMPLE_MONTH_START.getMonth(),
      FIRST_OFFERED_DAY
    ),
    errors: [{ kind: 'required', message: STAY_ERROR_TEXT[StayErrorKind.Order] }],
  },
} as const;
