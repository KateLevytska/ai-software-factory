import { Component, input, linkedSignal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MosaicSpan } from '@shared/models/mosaic-span.enum';
import { Icon } from '@shared/ui/icon/icon';

/**
 * A card of a showcase (pattern home-showcase): the item's photo under a gradient, a badge in the top
 * left corner (projected `cardBadge`), its heading and facts (projected content) and an arrow; the
 * whole card links to the item's page and rises a little on hover.
 */
@Component({
  selector: '__prefix__-photo-card',
  imports: [Icon, NgOptimizedImage, RouterLink],
  templateUrl: './photo-card.html',
  host: {
    // The card rises a little on hover; with reduced motion it stays.
    class:
      'on-scrim block overflow-hidden rounded-card shadow-sm transition hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0',
    '[class]': 'span()',
  },
})
export class PhotoCard {
  readonly heading = input.required<string>();
  /** The item's photo (absolute or from the API); without one the scrim colour stays. */
  readonly photo = input<string | null>(null);
  readonly link = input.required<string | readonly string[]>();
  /** Columns the card takes in the mosaic (utils/choose-mosaic-span.util.ts). */
  readonly span = input(MosaicSpan.Half);

  protected readonly photoSrc = linkedSignal(() => this.photo());

  /** The photo did not load: the card keeps its scrim background (FE-PERF-05). */
  protected hidePhoto(): void {
    this.photoSrc.set(null);
  }
}
