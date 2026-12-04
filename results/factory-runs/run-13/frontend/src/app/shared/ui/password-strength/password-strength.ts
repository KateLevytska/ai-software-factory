import { Component, computed, input } from '@angular/core';
import { PASSWORD_STRENGTH_CONFIG } from '@shared/config/password-strength.config';
import { calculatePasswordScore } from '@shared/utils/calculate-password-score.util';
import { findPasswordStrength } from '@shared/utils/find-password-strength.util';
import { listRange } from '@shared/utils/list-range.util';
import {
  PASSWORD_STRENGTH_PARTS,
  PASSWORD_STRENGTH_TEXT,
  PASSWORD_STRENGTH_WORDS,
} from './password-strength.constants';

/**
 * The strength of the password being set (`ht-password-strength`, DEF-FLD-05): a meter of eight
 * cells, one for each point the password earns, and the word for it — weak up to 2, medium 3–6,
 * strong from 7. The password comes in as an input; the word says what the cells draw.
 */
@Component({
  selector: 'ht-password-strength',
  templateUrl: './password-strength.html',
  host: { class: 'contents' },
})
export class PasswordStrength {
  readonly password = input('');

  protected readonly text = PASSWORD_STRENGTH_TEXT;
  protected readonly parts = PASSWORD_STRENGTH_PARTS;
  protected readonly maxScore = PASSWORD_STRENGTH_CONFIG.maxScore;
  protected readonly cells = listRange(1, PASSWORD_STRENGTH_CONFIG.maxScore);
  protected readonly score = computed(() => calculatePasswordScore(this.password()));
  protected readonly word = computed(
    () => PASSWORD_STRENGTH_WORDS[findPasswordStrength(this.score())]
  );
}
