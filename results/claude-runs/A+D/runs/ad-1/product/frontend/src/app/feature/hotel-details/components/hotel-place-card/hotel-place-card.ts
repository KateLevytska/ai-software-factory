import { Component, computed, input } from '@angular/core';
import { MapPlace } from '@shared/models/map-place.model';
import { ScoreCard } from '@shared/ui/score-card/score-card';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';

/** The hotel's score (when there is one) and its map with the link the admin pasted (DEF-FORM-02). */
@Component({
  selector: 'ht-hotel-place-card',
  imports: [ScoreCard],
  template: `
    <section class="flex h-full flex-col gap-4 glass-card p-6 on-glass">
      <h2 class="font-heading text-title">{{ heading() }}</h2>
      <ht-score-card [score]="score()" [place]="place()" [texts]="text.scoreCard">
        @if (mapLink(); as link) {
          <a
            cardFooter
            [href]="link"
            target="_blank"
            rel="noopener"
            class="font-medium underline"
            >{{ text.viewOnMap }}</a
          >
        }
      </ht-score-card>
    </section>
  `,
})
export class HotelPlaceCard {
  readonly score = input<number | null>(null);
  readonly place = input<MapPlace | null>(null);
  readonly mapLink = input<string | null>(null);

  protected readonly text = HOTEL_DETAILS_TEXT;
  protected readonly heading = computed(() =>
    this.score() === null ? HOTEL_DETAILS_TEXT.location : HOTEL_DETAILS_TEXT.score
  );
}
