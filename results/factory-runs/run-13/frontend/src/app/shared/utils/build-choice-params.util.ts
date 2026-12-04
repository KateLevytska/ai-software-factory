import { CHANGE_FORM_CONFIG } from '@shared/config/change-form.config';
import type { StayRange } from '@shared/models/stay-range.model';

/** The stay and guests every choice of a change form asks the API for, with the page size (UC-9, UC-17). */
export function buildChoiceParams(choices: {
  readonly stay: StayRange;
  readonly guests: number;
}): Record<string, string | number> {
  return {
    checkIn: choices.stay.checkIn,
    checkOut: choices.stay.checkOut,
    guests: choices.guests,
    size: CHANGE_FORM_CONFIG.choicesSize,
  };
}
