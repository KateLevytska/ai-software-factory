import { Component, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { CoverPhoto } from '@shared/ui/cover-photo/cover-photo';
import { Icon } from '@shared/ui/icon/icon';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { OfferView } from '../../models/offer-view.model';

/** A free room of the hotel: its photo, facts, features and both prices; Details opens its dialog. */
@Component({
  selector: 'ht-room-offer-card',
  imports: [ButtonDirective, CoverPhoto, Icon],
  template: `
    <article class="flex h-full flex-col gap-3 glass-card p-2 on-glass md:flex-row">
      <div
        class="relative h-48 overflow-hidden bg-scrim md:h-auto md:min-h-48 md:w-2/5 md:shrink-0"
      >
        <ht-cover-photo [photo]="offer().photos[0] ?? null" />
      </div>
      <div class="flex flex-1 flex-col gap-2 p-2">
        <h3 class="font-heading text-subtitle font-semibold">{{ offer().name }}</h3>
        <p class="text-text-secondary">{{ offer().category }} · {{ offer().facts }}</p>
        @if (offer().description) {
          <p class="line-clamp-2">{{ offer().description }}</p>
        }
        <ul class="flex flex-wrap gap-3 text-body-sm">
          @for (feature of offer().featureLooks; track feature.label) {
            <li class="flex items-center gap-1">
              <ht-icon [name]="feature.icon" />{{ feature.label }}
            </li>
          }
        </ul>
        <div class="mt-auto flex flex-col gap-3 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="font-heading text-subtitle font-semibold">{{ offer().perNight }}</p>
            <p class="text-text-secondary">{{ offer().forStay }}</p>
          </div>
          <button pButton type="button" (click)="opened.emit()">{{ text.details }}</button>
        </div>
      </div>
    </article>
  `,
  host: { class: 'h-full' },
})
export class RoomOfferCard {
  readonly offer = input.required<OfferView>();
  readonly opened = output<void>();

  protected readonly text = HOTEL_DETAILS_TEXT;
}
