import { Component, input } from '@angular/core';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';

/**
 * The design system's card-shaped placeholder (`ht-skeleton-card`) for a list or a grid while it
 * loads: the list's hotel card (default), a room's card (`room`), the home page's photo card
 * (`photo`), the front desk's booking card (`desk`) and the admin's row (`row`). It is hidden from
 * assistive technology: the page that shows it says what loads. The host has no box of its own, so
 * the `<article>` stretches to its cell (`h-full`).
 */
@Component({
  selector: 'ht-skeleton-card',
  templateUrl: './skeleton-card.html',
  host: { class: 'contents' },
})
export class SkeletonCard {
  readonly variant = input(SkeletonCardVariant.Default);

  protected readonly variants = SkeletonCardVariant;
}
