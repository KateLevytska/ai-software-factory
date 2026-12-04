import { Component } from '@angular/core';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { SearchPanelVariant } from '@shared/models/search-panel-variant.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { HotelHeader } from '@shared/ui/hotel-header/hotel-header';
import { HotelInfo } from '@shared/ui/hotel-info/hotel-info';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { RoomList } from '@shared/ui/room-list/room-list';
import { RoomsSection } from '@shared/ui/rooms-section/rooms-section';
import { Score } from '@shared/ui/score/score';
import { SearchPanel } from '@shared/ui/search-panel/search-panel';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { Stars } from '@shared/ui/stars/stars';
import {
  CARD_SAMPLE_AMENITIES,
  CARD_SAMPLE_STARS,
  CARD_SAMPLE_TEXT,
} from '../../models/card-samples.constants';
import {
  HOTEL_PAGE_SAMPLE_CRUMBS,
  HOTEL_PAGE_SAMPLE_MAP,
  HOTEL_PAGE_SAMPLE_TEXT,
} from '../../models/hotel-page-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the hotel page's components: `ht-hotel-header`, `ht-hotel-info` (with a score and
 * without one), `ht-room-list` (the skeleton cards of the rooms loading) and `ht-rooms-section`,
 * each on the photo backdrop the page lies on, so they can be compared with `components.html`; the
 * room card itself is in the gallery of the cards.
 */
@Component({
  selector: 'ht-hotel-page-gallery',
  imports: [
    AmenityList,
    Button,
    EmptyState,
    GalleryCell,
    GallerySection,
    HotelHeader,
    HotelInfo,
    Icon,
    PhotoBackdrop,
    RoomList,
    RoomsSection,
    Score,
    SearchPanel,
    SkeletonCard,
    Stars,
  ],
  templateUrl: './hotel-page-gallery.html',
  host: { class: 'contents' },
})
export class HotelPageGallery {
  protected readonly text = CARD_SAMPLE_TEXT;
  protected readonly pageText = HOTEL_PAGE_SAMPLE_TEXT;
  protected readonly search = COMMON_TEXT.search;
  protected readonly starCount = CARD_SAMPLE_STARS.length;
  protected readonly amenities = CARD_SAMPLE_AMENITIES;
  protected readonly crumbs = HOTEL_PAGE_SAMPLE_CRUMBS;
  protected readonly map = HOTEL_PAGE_SAMPLE_MAP;
  protected readonly tiles = AmenityListVariant.Tiles;
  protected readonly roomSearch = SearchPanelVariant.Rooms;
  protected readonly skeletonRoom = SkeletonCardVariant.Room;
}
