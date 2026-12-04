import { Component, computed, input } from '@angular/core';
import { Amenity } from '@shared/api/generated/api-models';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { listAmenityEntries } from '@shared/utils/list-amenity-entries.util';
import { AMENITY_LIST_CONFIG } from './amenity-list.config';
import { AMENITY_LIST_PARTS } from './amenity-list.constants';

/**
 * The amenities of a hotel or the features of a room as icon and word (`ht-amenity-list`): the
 * default variant the first two amenities, `tiles` all of them as tiles, `features` a room's
 * features. Each value has its own icon, so the list is given the values — `amenities` or `features`
 * — and the word and icon of each are chosen here, once, not by every screen. The host has no box.
 */
@Component({
  selector: 'ht-amenity-list',
  imports: [Icon],
  templateUrl: './amenity-list.html',
  host: { class: 'contents' },
})
export class AmenityList {
  readonly variant = input(AmenityListVariant.Default);
  /** The hotel's amenities (variants `default` and `tiles`). */
  readonly amenities = input<readonly Amenity[]>([]);
  /** The keys of the room's features (variant `features`). */
  readonly features = input<readonly string[]>([]);

  protected readonly parts = computed(() => AMENITY_LIST_PARTS[this.variant()]);
  protected readonly entries = computed(() =>
    listAmenityEntries(
      this.variant(),
      { amenities: this.amenities(), features: this.features() },
      AMENITY_LIST_CONFIG.shortCount
    )
  );
}
