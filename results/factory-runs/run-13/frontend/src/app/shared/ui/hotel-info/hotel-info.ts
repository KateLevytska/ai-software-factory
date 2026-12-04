import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import type { GeoPoint } from '@shared/api/generated/api-models';
import { CardVariant } from '@shared/models/card-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Card } from '@shared/ui/card/card';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { buildMapEmbedUrl } from '@shared/utils/build-map-embed-url.util';
import { HOTEL_INFO_TEXT } from './hotel-info.constants';

/**
 * «Про готель» with the amenities, beside a card with the score (only when the page passes one) and
 * the hotel's map with «Мапа» (`ht-hotel-info`): both cards `glass`, one height. Slots:
 * `description`, `amenities` (an `ht-amenity-list` `tiles`), `score` (an `ht-score`). The map is
 * Google's embedded map of the hotel's coordinates, loaded once the page is idle; «Мапа» opens the
 * link the admin pasted in a new tab (DEF-FORM-02). The host has no box of its own.
 */
@Component({
  selector: 'ht-hotel-info',
  imports: [Card, Icon, LinkButton],
  templateUrl: './hotel-info.html',
  host: { class: 'contents' },
})
export class HotelInfo {
  /** The hotel's Google Maps link, as the admin pasted it. */
  readonly mapLink = input.required<string>();
  /** The coordinates the server read from that link. */
  readonly location = input.required<GeoPoint>();

  private readonly sanitizer = inject(DomSanitizer);
  protected readonly text = HOTEL_INFO_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly glass = CardVariant.Glass;
  /** Google's embedded map of the place: an address the app builds itself, so the frame may load it. */
  protected readonly mapSrc = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(buildMapEmbedUrl(this.location()))
  );
}
