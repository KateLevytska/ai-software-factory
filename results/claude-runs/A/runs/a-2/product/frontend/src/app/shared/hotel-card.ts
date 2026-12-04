import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HotelCard as HotelCardModel } from '../core/api/models';
import { apiFile } from '../core/api/api.interceptor';
import { ProductConfigStore } from '../core/config/product-config';
import { formatScore, perNight, reviewsLabel } from '../core/format/format';
import { Icon } from './icon';

/** A hotel in a list: its photo, score, price from, and a link that keeps the dates and guests. */
@Component({
  selector: 'ht-hotel-card',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let h = hotel();
    <article class="yc-card group flex h-full flex-col" data-testid="hotel-card">
      <a [routerLink]="['/hotels', h.id]" [queryParams]="stay()" class="bg-mist relative block aspect-[4/3] overflow-hidden">
        @if (photo(); as src) {
          <img
            [src]="src"
            [alt]="h.name"
            [attr.loading]="priority() ? 'eager' : 'lazy'"
            class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        }
        @if (h.score !== null) {
          <span class="yc-blur bg-paper/90 absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-1 text-xs font-bold">
            <ht-icon name="star-fill" size="0.8rem" />{{ score() }}
          </span>
        }
      </a>
      <div class="flex flex-1 flex-col p-4">
        <h3 class="text-lg leading-snug">
          <a [routerLink]="['/hotels', h.id]" [queryParams]="stay()" class="hover:underline">{{ h.name }}</a>
        </h3>
        <p class="text-muted mt-1 flex items-center gap-1 text-sm">
          <ht-icon name="map-marker" size="0.9rem" />{{ h.city }}, {{ h.address }}
        </p>
        <p class="text-muted mt-1 text-xs">{{ h.reviewsCount ? reviews() : 'Ще немає відгуків' }}</p>
        @if (amenities().length) {
          <ul class="mt-3 flex flex-wrap gap-1" aria-label="Зручності">
            @for (amenity of amenities(); track amenity) {
              <li class="yc-chip">{{ amenity }}</li>
            }
          </ul>
        }
        <div class="mt-auto flex items-end justify-between gap-3 pt-4">
          <p class="text-sm">
            від <span class="text-lg font-bold" data-testid="price-from">{{ price() }}</span>
          </p>
          <a
            [routerLink]="['/hotels', h.id]"
            [queryParams]="stay()"
            class="yc-btn-outline yc-btn-sm"
            [attr.aria-label]="'Переглянути ' + h.name"
          >
            Переглянути <ht-icon name="arrow-right" size="0.9rem" />
          </a>
        </div>
      </div>
    </article>
  `,
})
export class HotelCard {
  private readonly config = inject(ProductConfigStore);
  readonly hotel = input.required<HotelCardModel>();
  /** The dates and guests of the search, kept on the hotel's page. */
  readonly stay = input<Record<string, string | number | undefined>>({});
  /** The first cards of a page load their photo at once. */
  readonly priority = input(false);

  protected readonly photo = computed(() => apiFile(this.hotel().photoUrl));
  protected readonly score = computed(() => formatScore(this.hotel().score));
  protected readonly reviews = computed(() => reviewsLabel(this.hotel().reviewsCount));
  protected readonly price = computed(() => perNight(this.hotel().priceFrom));
  protected readonly amenities = computed(() =>
    this.hotel()
      .amenities.slice(0, 4)
      .map((code) => this.config.amenityLabel(code)),
  );
}
