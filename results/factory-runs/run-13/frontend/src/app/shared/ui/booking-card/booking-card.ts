import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { environment } from '@env/environment';
import { Photo } from '@shared/api/generated/api-models';
import { BookingCardVariant } from '@shared/models/booking-card-variant.enum';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoPlace } from '@shared/ui/photo/photo';

/**
 * The design system's booking card (`ht-booking-card`). Default: the customer's booking — the
 * photo (inputs `photo` and `photoAlt`), hotel (`title`), city (`place`), dates and nights, guests,
 * state, price and actions. `desk`: the front desk's — the state on its own line, the period and
 * nights, then the list of `hotel`, the room, the guests, `guest` and `phone` (each an `<li>` of
 * the screen) and the actions. Slots shared by both: `state`, `dates`, `nights`, `guests`,
 * `actions`. The host has no box: the article stretches to its cell (`h-full`).
 */
@Component({
  selector: 'ht-booking-card',
  imports: [Icon, NgTemplateOutlet, PhotoPlace],
  templateUrl: './booking-card.html',
  host: { class: 'contents' },
})
export class BookingCard {
  readonly variant = input(BookingCardVariant.Default);
  /** The hotel's photo as the API gives it (variant `default`); none shows the default picture. */
  readonly photo = input<Photo | null>(null);
  /** What the photo shows, for a person who cannot see it. */
  readonly photoAlt = input('');
  /** Where the photo's paths lie: the API unless told otherwise (a sample of the gallery lies on this site). */
  readonly origin = input<string>(environment.apiBaseUrl);

  protected readonly separator = MIDDLE_DOT;
  protected readonly isDesk = computed(() => this.variant() === BookingCardVariant.Desk);
}
