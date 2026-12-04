import { Component, computed, inject } from '@angular/core';
import { AppRoute } from '@core/routing/app-route.enum';
import { ListView } from '@shared/models/list-view.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { HotelCardVariant } from '@shared/models/hotel-card-variant.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { HeroBanner } from '@shared/ui/hero-banner/hero-banner';
import { Button } from '@shared/ui/button/button';
import { HotelCardView } from '@shared/ui/hotel-card/hotel-card';
import { HotelMosaic } from '@shared/ui/hotel-mosaic/hotel-mosaic';
import { Icon } from '@shared/ui/icon/icon';
import { Link } from '@shared/ui/link/link';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { PopularHotels } from '@shared/ui/popular-hotels/popular-hotels';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { Stars } from '@shared/ui/stars/stars';
import { listRange } from '@shared/utils/list-range.util';
import { RiseDelayDirective } from './components/rise-delay/rise-delay.directive';
import { HOME_CONFIG } from './home.config';
import { HOME_TEXT } from './models/home.constants';
import { PopularHotelsService } from './services/popular-hotels-service/popular-hotels-service';
import { splitTitleLetters } from './utils/split-title-letters.util';

/**
 * The start page (`/`, UC-1, BKG-HOME-001): the banner with its two ways to the hotels, and the
 * most booked hotels with the rooms free tonight — in the API's order, each opening its page.
 * Loading shows skeleton cards, an empty answer the way to the whole list, a failure a retry; the
 * banner is there in every state.
 */
@Component({
  selector: 'ht-home-page',
  imports: [
    Button,
    EmptyState,
    ErrorState,
    HeroBanner,
    HotelCardView,
    HotelMosaic,
    Icon,
    Link,
    LinkButton,
    RiseDelayDirective,
    PopularHotels,
    SkeletonCard,
    Stars,
  ],
  templateUrl: './home-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class HomePage {
  private readonly popular = inject(PopularHotelsService).listResource();

  protected readonly text = HOME_TEXT;
  protected readonly views = ListView;
  protected readonly hotelsLink = ['/', AppRoute.Hotels];
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly photoCard = HotelCardVariant.Photo;
  protected readonly photoSkeleton = SkeletonCardVariant.Photo;
  protected readonly titleWords = splitTitleLetters(HOME_TEXT.title);
  protected readonly skeletons = listRange(1, HOME_CONFIG.skeletonCount);

  /** The popular hotels, once the answer has come; a failed request has none, and reading it would throw. */
  protected readonly hotels = computed(() => (this.popular.hasValue() ? this.popular.value() : []));
  protected readonly view = computed(() => {
    if (this.popular.isLoading()) return ListView.Loading;
    if (this.popular.error()) return ListView.Error;
    return this.hotels().length === 0 ? ListView.Empty : ListView.Loaded;
  });

  protected retry(): void {
    this.popular.reload();
  }
}
