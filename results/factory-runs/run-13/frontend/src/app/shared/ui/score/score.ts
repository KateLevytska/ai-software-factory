import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ScoreVariant } from '@shared/models/score-variant.enum';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The hotel's score (`ht-score`): the mean of the stars with one decimal. Default: the number (slot
 * `value`), its word (`word`) and the number of reviews (`count`); `compact`: a star and the number
 * (`value`). A card passes it only when the hotel has a score. The host has no box of its own.
 */
@Component({
  selector: 'ht-score',
  imports: [Icon, NgTemplateOutlet],
  templateUrl: './score.html',
  host: { class: 'contents' },
})
export class Score {
  readonly variant = input(ScoreVariant.Default);

  protected readonly separator = MIDDLE_DOT;
  protected readonly compact = computed(() => this.variant() === ScoreVariant.Compact);
}
