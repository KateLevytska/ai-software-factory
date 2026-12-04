import { Component, input } from '@angular/core';
import { environment } from '@env/environment';
import type { Photo } from '@shared/api/generated/api-models';
import { HotelGlance } from '@shared/ui/hotel-glance/hotel-glance';
import { PhotoPlace } from '@shared/ui/photo/photo';

/**
 * The content of the review dialog (`ht-review-form`): the hotel reviewed — its photo, name (slot
 * `title`), place (`place`) and score (`score`, an `ht-score`, left out when the hotel has none) —,
 * a `notice` for a failure, the stars (`rating`, an `ht-rating-field`) and the comment (`comment`,
 * an `ht-text-area` with its counter).
 */
@Component({
  selector: 'ht-review-form',
  imports: [HotelGlance, PhotoPlace],
  templateUrl: './review-form.html',
  host: { class: 'contents' },
})
export class ReviewForm {
  readonly photo = input<Photo | null>(null);
  readonly photoAlt = input('');
  readonly origin = input<string>(environment.apiBaseUrl);
}
