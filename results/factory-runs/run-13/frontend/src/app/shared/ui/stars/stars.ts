import { Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { STAR_WORDS } from '@shared/models/star-words.constants';
import { Icon } from '@shared/ui/icon/icon';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { listRange } from '@shared/utils/list-range.util';

/**
 * A hotel's stars (`ht-stars`, an integer 1–5): that many star icons, with the number in words
 * («4 зірки») for assistive technology, so the count is never only a picture. The host has no box of
 * its own, so the template's `<p>` is the root.
 */
@Component({
  selector: 'ht-stars',
  imports: [Icon],
  templateUrl: './stars.html',
  host: { class: 'contents' },
})
export class Stars {
  /** How many stars the hotel has. */
  readonly count = input.required<number>();

  private readonly locale = inject(LOCALE_ID);
  protected readonly stars = computed(() => listRange(1, this.count()));
  protected readonly words = computed(
    () => `${this.count()} ${findPluralNoun(STAR_WORDS, this.count(), this.locale)}`
  );
}
