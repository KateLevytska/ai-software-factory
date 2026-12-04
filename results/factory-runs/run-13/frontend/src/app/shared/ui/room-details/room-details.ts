import { Component, input } from '@angular/core';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import type { RoomDetailsViewModel } from '@shared/models/room-details.model';
import type { StaySummaryViewModel } from '@shared/models/stay-summary.model';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { Badge } from '@shared/ui/badge/badge';
import { RoomPhotos } from '@shared/ui/room-photos/room-photos';
import { StaySummary } from '@shared/ui/stay-summary/stay-summary';

/**
 * The content of a room's dialog (`ht-room-details`): every photo (`ht-room-photos`) beside the
 * category, the facts, the description, the features as icon and word and the summary of the stay
 * with its price. The host has no box of its own.
 */
@Component({
  selector: 'ht-room-details',
  imports: [AmenityList, Badge, RoomPhotos, StaySummary],
  templateUrl: './room-details.html',
  host: { class: 'contents' },
})
export class RoomDetails {
  readonly room = input.required<RoomDetailsViewModel>();
  readonly stay = input.required<StaySummaryViewModel>();

  protected readonly featuresVariant = AmenityListVariant.Features;
}
