import { Component, computed, input } from '@angular/core';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { BADGE_CORNER_CLASS, BADGE_PARTS } from './badge.constants';

/**
 * The design system's badge (`ht-badge`): the state of a booking or a person in words with a dot
 * (never colour alone), or a small count (`count`). The words are the content.
 */
@Component({
  selector: 'ht-badge',
  templateUrl: './badge.html',
  host: { class: 'contents' },
})
export class Badge {
  readonly variant = input(BadgeVariant.Default);
  /** The badge sits on the corner of the control it lies in (the host has no box to place, so the badge itself is placed). */
  readonly corner = input(false);

  protected readonly parts = computed(() => BADGE_PARTS[this.variant()]);
  protected readonly rootClass = computed(() =>
    this.corner() ? `${this.parts().root} ${BADGE_CORNER_CLASS}` : this.parts().root
  );
}
