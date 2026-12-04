import { NgOptimizedImage, NgTemplateOutlet } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '@env/environment';
import { Photo } from '@shared/api/generated/api-models';
import { HotelCardVariant } from '@shared/models/hotel-card-variant.enum';
import { PRICE_TEXT } from '@shared/models/price-text.constants';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { PhotoImageState } from '@shared/ui/photo/photo-image-state';
import { HOTEL_CARD_CONFIG } from './hotel-card.config';
import { HOTEL_CARD_TEXT } from './hotel-card.constants';

let nextCardId = 0;

/**
 * The design system's hotel card (`ht-hotel-card`). Default: the list's card — the photo (the
 * inputs `photo` and `photoAlt`: `ht-photo` shows the default picture without one), the name, stars,
 * place, score, amenities, «від X / ніч» and the action (slots `title`, `stars`, `place`, `score`,
 * `amenities`, `price`, `action`). `photo`: the home page's mosaic card — a full photo (the same inputs and `origin`; the
 * default picture without one or when its file does not load, DEF-UI-11) under a scrim, stars, name (`title`), city and free rooms
 * (`city`, `rooms`) and an arrow link to `link`. The host has no box of its own: the article
 * stretches to its cell (`h-full`), its action at the bottom.
 */
@Component({
  selector: 'ht-hotel-card',
  imports: [Icon, NgOptimizedImage, NgTemplateOutlet, PhotoPlace, RouterLink],
  templateUrl: './hotel-card.html',
  host: { class: 'contents' },
})
export class HotelCardView {
  readonly variant = input(HotelCardVariant.Default);
  /** The hotel's photo as the API gives it (variant `default`); none shows the default picture. */
  readonly photo = input<Photo | null>(null);
  /** What the photo shows, for a person who cannot see it. */
  readonly photoAlt = input('');
  /** Where the photo's paths lie: the API unless told otherwise (a sample of the gallery lies on this site). */
  readonly origin = input<string>(environment.apiBaseUrl);
  /** The hotel's page the arrow of variant `photo` opens, as router commands. */
  readonly link = input<readonly string[]>([]);

  protected readonly text = HOTEL_CARD_TEXT;
  protected readonly priceText = PRICE_TEXT;
  protected readonly separator = MIDDLE_DOT;
  protected readonly titleId = `hotel-card-title-${nextCardId}`;
  protected readonly linkId = `hotel-card-link-${nextCardId++}`;
  /** The mosaic card's image and the default picture that takes its place (DEF-UI-11, FE-PERF-05). */
  protected readonly state = new PhotoImageState(
    this.photo,
    this.origin,
    signal(HOTEL_CARD_CONFIG.photoSizes)
  );
  protected readonly photoVariant = HotelCardVariant.Photo;
}
