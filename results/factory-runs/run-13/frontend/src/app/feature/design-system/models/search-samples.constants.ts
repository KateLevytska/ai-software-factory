import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ROOM_WORDS } from '@shared/models/room-words.constants';
import { CHOICE_SAMPLES } from './choice-samples.constants';
import { BUTTON_SAMPLE_LABEL, RESET_LABEL } from './design-system.constants';
import { INPUT_SAMPLES } from './input-samples.constants';

/** The rooms the search offers are the product's buckets («1», «2», «3+»): the stepper runs from the least to the most of them. */
const NON_DIGITS = /\D/g;
const ROOMS_CHOICES = PRODUCT_CONFIG.domain.stay.roomsBuckets.map(bucket =>
  Number(bucket.replace(NON_DIGITS, ''))
);
const ROOMS_FEWEST = Math.min(...ROOMS_CHOICES);
const ROOMS_MOST = Math.max(...ROOMS_CHOICES);

/** The words of the search panel's samples and the fields of its two variants (the design's templates). */
export const SEARCH_SAMPLES = {
  search: BUTTON_SAMPLE_LABEL[ButtonVariant.Primary],
  destination: CHOICE_SAMPLES.search,
  dates: CHOICE_SAMPLES.dateRange,
  guests: INPUT_SAMPLES.stepper,
  rooms: {
    label: 'Кількість номерів',
    min: ROOMS_FEWEST,
    max: ROOMS_MOST,
    units: ROOM_WORDS,
    value: ROOMS_FEWEST,
  },
  category: CHOICE_SAMPLES.select,
} as const;

/** The states of the hotels' search panel the gallery shows: as it is, an error at the dates, a busy «Знайти». */
export const SEARCH_PANEL_STATES = [
  { id: 'default', invalid: false, busy: false },
  { id: 'dates-error', invalid: true, busy: false },
  { id: 'busy', invalid: false, busy: true },
] as const;

/** The two filter bars the gallery shows: closed, as on phones, and open under its button. */
export const FILTER_BAR_STATES = [
  { id: 'default', open: false },
  { id: 'open', open: true },
] as const;

/** The words of the filter bar's samples: what a screen puts in it. */
export const FILTER_SAMPLE_TEXT = {
  amenities: CHOICE_SAMPLES.multiselect,
  reset: RESET_LABEL,
} as const;
