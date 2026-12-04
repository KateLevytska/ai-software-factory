import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Booking } from '../core/api/models';
import { apiFile } from '../core/api/api.interceptor';
import { ProductConfigStore } from '../core/config/product-config';
import { formatDateRange, formatInstant, guestsLabel, money, nightsLabel, perNight } from '../core/format/format';
import { Icon } from './icon';
import { StatusBadge } from './status-badge';

/** A booking: dates, room, guests, whom it is for, its state and price; the actions come from outside. */
@Component({
  selector: 'ht-booking-card',
  imports: [StatusBadge, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let b = booking();
    <article
      class="yc-card grid"
      [class]="view() === 'customer' ? 'sm:grid-cols-[11rem_1fr]' : ''"
      [id]="'booking-' + b.id"
      data-testid="booking-card"
    >
      @if (view() === 'customer') {
        <a
          [routerLink]="['/hotels', b.hotel.id]"
          class="bg-mist block aspect-[4/3] overflow-hidden sm:aspect-auto"
          [attr.aria-label]="b.hotel.name"
        >
          @if (photo(); as src) {
            <img [src]="src" alt="" class="h-full w-full object-cover" loading="lazy" />
          }
        </a>
      }
      <div class="flex flex-col gap-3 p-4">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p class="text-muted text-xs">{{ b.reference }}{{ b.createdByHotel ? ' · оформлено готелем' : '' }}</p>
            @if (view() === 'customer') {
              <h3 class="text-lg">
                <a [routerLink]="['/hotels', b.hotel.id]" class="hover:underline">{{ b.hotel.name }}</a>
              </h3>
              <p class="text-muted flex items-center gap-1 text-sm"><ht-icon name="map-marker" size="0.85rem" />{{ b.hotel.city }}</p>
            } @else {
              <h3 class="text-lg" data-testid="booking-guest">{{ b.guest.name }}</h3>
              <p class="text-muted text-sm">
                {{ b.guest.kind === 'customer' ? 'Клієнт з обліковим записом' : 'Гість без облікового запису'
                }}{{ b.guest.phone ? ' · ' + b.guest.phone : '' }}{{ b.guest.email ? ' · ' + b.guest.email : '' }}
              </p>
            }
          </div>
          <ht-status-badge [status]="b.status" />
        </div>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt class="text-muted text-xs">Дати</dt>
            <dd class="font-semibold" data-testid="booking-dates">{{ dates() }}</dd>
          </div>
          <div>
            <dt class="text-muted text-xs">Номер</dt>
            <dd>№ {{ b.room.number }} · {{ category() }}</dd>
          </div>
          <div>
            <dt class="text-muted text-xs">Гості</dt>
            <dd>{{ guests() }}</dd>
          </div>
          <div>
            <dt class="text-muted text-xs">{{ nights() }}</dt>
            <dd class="font-semibold">{{ total() }}</dd>
            <dd class="text-muted text-xs">{{ night() }}</dd>
          </div>
        </dl>
        @if (b.status === 'rejected' && b.rejectionReason) {
          <p class="border-ink bg-mist border-l-2 px-3 py-2 text-sm" data-testid="rejection-reason">
            <span class="font-semibold">Причина відхилення:</span> {{ b.rejectionReason }}
          </p>
        }
        @if (b.status === 'call_requested' && view() === 'customer') {
          <p class="border-ink bg-mist border-l-2 px-3 py-2 text-sm">Готелю потрібно уточнити деталі телефоном: очікуйте дзвінка.</p>
        }
        @if (b.review; as review) {
          <div class="border-ink border-l-2 px-3 py-1 text-sm" data-testid="booking-review">
            <p class="font-semibold">Ваш відгук{{ review.stars ? ': ' + review.stars + ' з ' + ratingMax : '' }}</p>
            @if (review.comment) {
              <p class="text-muted mt-1">{{ review.comment }}</p>
            }
          </div>
        }
        <div class="mt-auto flex flex-wrap items-center gap-2">
          <ng-content />
        </div>
        @if (view() === 'desk') {
          <p class="text-muted text-[11px]">Створено {{ created() }}</p>
        }
      </div>
    </article>
  `,
})
export class BookingCard {
  private readonly config = inject(ProductConfigStore);
  protected readonly ratingMax = this.config.config.fields.ratingMax;
  readonly booking = input.required<Booking>();
  readonly view = input<'customer' | 'desk'>('customer');

  protected readonly photo = computed(() => apiFile(this.booking().hotel.photoUrl));
  protected readonly dates = computed(() => formatDateRange(this.booking().checkIn, this.booking().checkOut));
  protected readonly category = computed(() => this.config.categoryLabel(this.booking().room.category));
  protected readonly guests = computed(() => guestsLabel(this.booking().guests));
  protected readonly nights = computed(() => `За ${nightsLabel(this.booking().nights)}`);
  protected readonly total = computed(() => money(this.booking().totalPrice));
  protected readonly night = computed(() => perNight(this.booking().pricePerNight));
  protected readonly created = computed(() => formatInstant(this.booking().createdAt));
}
