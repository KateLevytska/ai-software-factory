import { Component, ElementRef, computed, input, model, viewChildren } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { findRatingAfterKey } from '@shared/utils/find-rating-after-key.util';
import { listRange } from '@shared/utils/list-range.util';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import {
  RATING_FIELD_CONFIG,
  RATING_FIELD_PARTS,
  RATING_FIELD_TEXT,
} from './rating-field.constants';

/**
 * Stars chosen as a radio group (`ht-rating-field`) for Signal Forms: `fields.ratingMax` stars, the
 * chosen one and those before it filled, with «N/5» after them. The keyboard is a radio group's:
 * one star is in the tab order (the chosen one, else the first), the arrows move and choose, Home and
 * End jump to the ends. The hint under the stars is the screen's words (the apology at 1–2 stars).
 */
@Component({
  selector: 'ht-rating-field',
  imports: [Icon],
  templateUrl: './rating-field.html',
  host: { class: 'contents' },
})
export class RatingField extends BaseFieldControl<number | null> {
  readonly value = model<number | null>(null);
  /** The most stars; a form that sets no maximum (`undefined`) leaves `fields.ratingMax`. */
  readonly max = input<number | undefined>(RATING_FIELD_CONFIG.max);

  protected readonly text = RATING_FIELD_TEXT;
  protected readonly parts = RATING_FIELD_PARTS;
  protected readonly top = computed(() => this.max() ?? RATING_FIELD_CONFIG.max);
  protected readonly stars = computed(() => listRange(RATING_FIELD_CONFIG.min, this.top()));
  protected readonly starButtons = viewChildren<ElementRef<HTMLButtonElement>>('star');
  /** The star in the tab order: the chosen one, else the first. */
  protected readonly tabStop = computed(() => this.value() ?? RATING_FIELD_CONFIG.min);

  protected choose(stars: number): void {
    this.value.set(stars);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const next = findRatingAfterKey(event.key, this.value() ?? 0, {
      min: RATING_FIELD_CONFIG.min,
      max: this.top(),
    });
    if (next === null) return;
    event.preventDefault();
    this.value.set(next);
    this.starButtons()[next - RATING_FIELD_CONFIG.min]?.nativeElement.focus();
  }
}
