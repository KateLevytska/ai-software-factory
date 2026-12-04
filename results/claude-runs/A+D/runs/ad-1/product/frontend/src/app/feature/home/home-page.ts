import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { CatalogService } from '@shared/services/catalog-service/catalog-service';
import { HeroBanner } from '@shared/ui/hero-banner/hero-banner';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoCard } from '@shared/ui/photo-card/photo-card';
import { ShowcaseSection } from '@shared/ui/showcase-section/showcase-section';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { chooseMosaicSpan } from '@shared/utils/choose-mosaic-span.util';
import { listStars } from '@shared/utils/list-stars.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { HOME_TEXT } from './models/home.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** The start page (pattern home-showcase, DEF-UI-02): the banner and the popular hotels (BKG-HOME-001). */
@Component({
  selector: 'ht-home-page',
  imports: [RouterLink, ButtonDirective, HeroBanner, Icon, PhotoCard, ShowcaseSection],
  templateUrl: './home-page.html',
})
export class HomePage {
  private readonly catalog = inject(CatalogService);

  protected readonly text = HOME_TEXT;
  protected readonly hotelsLink = buildRouteCommands(AppRoute.Hotels);
  protected readonly popular = this.catalog.readPopular(PRODUCT_CONFIG.domain.pages.popularHotels);
  protected readonly status = computed(() =>
    chooseLoadStatus({
      loading: this.popular.isLoading(),
      failed: Boolean(this.popular.error()),
      empty: !readResourceValue(this.popular)?.items.length,
    })
  );
  protected readonly cards = computed(() =>
    (readResourceValue(this.popular)?.items ?? []).map((hotel, index) => ({
      ...hotel,
      link: buildRouteCommands(AppRoute.Hotels, hotel.id),
      span: chooseMosaicSpan(index),
      starsLabel: HOME_TEXT.stars(hotel.stars),
      starList: listStars(hotel.stars),
      freeText: HOME_TEXT.freeTonight(hotel.freeRoomsTonight),
    }))
  );

  protected reload(): void {
    this.popular.reload();
  }
}
