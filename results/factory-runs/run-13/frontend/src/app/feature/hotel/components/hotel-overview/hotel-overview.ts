import { Component, computed, input } from '@angular/core';
import { AppRoute } from '@core/routing/app-route.enum';
import type { BreadcrumbItem } from '@shared/models/breadcrumb-item.model';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { HotelHeader } from '@shared/ui/hotel-header/hotel-header';
import { HotelInfo } from '@shared/ui/hotel-info/hotel-info';
import { PhotoGallery } from '@shared/ui/photo-gallery/photo-gallery';
import { Score } from '@shared/ui/score/score';
import { Stars } from '@shared/ui/stars/stars';
import type { HotelDetailsViewModel } from '../../models/hotel-details.model';
import { HOTEL_TEXT } from '../../models/hotel.constants';

/**
 * What a hotel's page shows of the hotel (UC-3): its head, its photos and «Про готель» with the
 * amenities, the score (only when it has one) and the map. It only shows: the page owns the data.
 * The host has no box of its own, so its blocks lie in the page's column.
 */
@Component({
  selector: 'ht-hotel-overview',
  imports: [AmenityList, HotelHeader, HotelInfo, PhotoGallery, Score, Stars],
  templateUrl: './hotel-overview.html',
  host: { class: 'contents' },
})
export class HotelOverview {
  readonly hotel = input.required<HotelDetailsViewModel>();

  protected readonly tiles = AmenityListVariant.Tiles;
  protected readonly crumbs = computed<readonly BreadcrumbItem[]>(() => [
    { label: HOTEL_TEXT.hotels, link: ['/', AppRoute.Hotels] },
    { label: this.hotel().name },
  ]);
}
