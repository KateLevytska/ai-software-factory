import { max, min, validate } from '@angular/forms/signals';
import type { SchemaPath } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import type { StayRange } from '@shared/models/stay-range.model';
import { hasFailedField } from '@shared/utils/has-failed-field.util';
import { validateStay } from '@shared/utils/validate-stay.util';
import { GuestsErrorKind } from './guests-error-kind.enum';
import { SearchRuleField } from './search-rule-field.enum';

/** The fields of a search the rules cover, as the form's model holds them. */
export interface SearchRulePaths {
  readonly stay: SchemaPath<StayRange | null>;
  readonly guests: SchemaPath<number>;
}

/** What the rules read from the page: today, the fields the API refused, and the search the address asks (the values the refusal was for). */
export interface SearchRuleContext {
  readonly today: () => Date;
  readonly failed: () => readonly string[];
  readonly applied: () => { readonly stay: StayRange | null; readonly guests: number };
}

/**
 * The rules every search of stays shares: the stay (BKG-INV-003) — the reason of `validateStay` at
 * the dates, and the `Limits` reason too while the API refuses the dates the field still holds —
 * and the guests (BKG-INV-002) from `domain.stay.guestsMin` to `guestsMax`, and the API's refusal
 * while the value is the refused one.
 */
export function applySearchRules(paths: SearchRulePaths, context: SearchRuleContext): void {
  const { guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;
  validate(paths.stay, ({ value }) => {
    const kind = validateStay(value(), context.today());
    const refused = hasFailedField(context.failed(), SearchRuleField.Dates, {
      draft: value(),
      applied: context.applied().stay,
    });
    const shown = kind ?? (refused ? StayErrorKind.Limits : null);
    return shown ? { kind: shown, message: STAY_ERROR_TEXT[shown] } : null;
  });
  min(paths.guests, guestsMin, { message: COMMON_TEXT.guestsInvalid });
  max(paths.guests, guestsMax, { message: COMMON_TEXT.guestsInvalid });
  validate(paths.guests, ({ value }) =>
    hasFailedField(context.failed(), SearchRuleField.Guests, {
      draft: value(),
      applied: context.applied().guests,
    })
      ? { kind: GuestsErrorKind.Refused, message: COMMON_TEXT.guestsInvalid }
      : null
  );
}
