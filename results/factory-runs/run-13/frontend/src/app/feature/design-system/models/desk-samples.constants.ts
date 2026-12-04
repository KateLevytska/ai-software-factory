import { DESK_TEXT } from '@shared/models/desk.constants';
import { DATE_RANGE_TEXT } from '@shared/ui/date-range-field/date-range-field.constants';
import { MENU_SAMPLE_USER } from './menu-samples.constants';

import { listRange } from '@shared/utils/list-range.util';

const GRID_CARD_COUNT = 4;

/** The samples of the front desk's components in the gallery (FE-TEXT-01), in the language of `identity.locale`. */
export const DESK_SAMPLES = {
  heading: `Вітаємо, ${MENU_SAMPLE_USER.fullName} (${MENU_SAMPLE_USER.role})`,
  lead: DESK_TEXT.leadOne,
  dates: DATE_RANGE_TEXT.placeholder,
  room: DESK_TEXT.room,
  states: DESK_TEXT.states,
  guest: DESK_TEXT.guest,
  hotel: DESK_TEXT.hotel,
  search: DESK_TEXT.search,
  /** How many cards the grid shows. */
  gridCards: listRange(1, GRID_CARD_COUNT),
} as const;
