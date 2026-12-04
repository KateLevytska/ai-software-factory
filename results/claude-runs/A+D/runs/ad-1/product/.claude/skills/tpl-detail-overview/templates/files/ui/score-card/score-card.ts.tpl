import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { DecimalPipe } from '@angular/common';
import { MapPlace } from '../../models/map-place.model';
import { ScoreCardTexts } from '../../models/score-card-texts.model';
import { buildMapEmbedUrl } from '../../utils/build-map-embed-url.util';
import { Icon } from '@shared/ui/icon/icon';

/**
 * A card of an item's score and place (pattern resource-details) on glass: the mean of its reviews'
 * stars on the product's rating scale (`PRODUCT_CONFIG.fields.ratingMin`…`ratingMax`) with one decimal, a star and its words — shown only when there is a
 * score —, the item's map embedded from its coordinates (DEF-UI-06, DEF-FORM-02) and links below
 * (projected `cardFooter`: View on map). It fills its cell, as tall as the card beside it.
 */
@Component({
  selector: '__prefix__-score-card',
  imports: [Icon, DecimalPipe],
  templateUrl: './score-card.html',
  host: { class: 'glass-card on-glass flex h-full flex-col gap-4 p-5' },
})
export class ScoreCard {
  /** The mean of the reviews' stars (`fields.ratingMin`…`ratingMax`); none while there is no rated review. */
  readonly score = input<number | null>(null);
  readonly texts = input.required<ScoreCardTexts>();
  /** Where the item is; no map without it. */
  readonly place = input<MapPlace | null>(null);

  private readonly sanitizer = inject(DomSanitizer);
  /** The embed is built from two numbers only, so it is trusted as a resource. */
  protected readonly mapUrl = computed(() => {
    const place = this.place();
    return place ? this.sanitizer.bypassSecurityTrustResourceUrl(buildMapEmbedUrl(place)) : null;
  });

  protected readonly verdict = computed(() => {
    const score = this.score();
    return score === null ? '' : this.texts().verdict(score);
  });
}
