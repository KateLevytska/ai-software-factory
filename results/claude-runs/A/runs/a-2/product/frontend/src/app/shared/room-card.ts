import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { Room } from '../core/api/models';
import { apiFile } from '../core/api/api.interceptor';
import { ProductConfigStore } from '../core/config/product-config';
import { guestsLabel, money, nightsLabel, perNight } from '../core/format/format';

/** A room of a hotel: its price per night and, for chosen dates, for the whole stay. */
@Component({
  selector: 'ht-room-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = room();
    <article class="yc-card grid sm:grid-cols-[14rem_1fr]" data-testid="room-card">
      <button
        type="button"
        class="bg-mist block aspect-[4/3] overflow-hidden sm:aspect-auto"
        (click)="details.emit()"
        [attr.aria-label]="'Деталі номера ' + r.name"
      >
        @if (photo(); as src) {
          <img [src]="src" alt="" loading="lazy" class="h-full w-full object-cover" />
        }
      </button>
      <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-muted text-xs font-semibold tracking-wide uppercase">{{ category() }}</p>
          <h3 class="mt-1 text-lg">{{ r.name }}</h3>
          <p class="text-muted mt-1 text-sm">
            до {{ capacity() }}{{ r.area ? ' · ' + r.area + ' м²' : '' }}{{ r.beds ? ' · ' + r.beds : '' }}
          </p>
          <button type="button" class="yc-btn-ghost mt-2 px-0" (click)="details.emit()">Деталі номера</button>
        </div>
        <div class="sm:text-right">
          <p class="text-lg font-bold" data-testid="room-price-night">{{ night() }}</p>
          @if (stay(); as total) {
            <p class="text-muted text-sm" data-testid="room-price-stay">{{ total }}</p>
          }
        </div>
      </div>
    </article>
  `,
})
export class RoomCard {
  private readonly config = inject(ProductConfigStore);
  readonly room = input.required<Room>();
  readonly details = output<void>();

  protected readonly photo = computed(() => apiFile(this.room().photos[0]?.url));
  protected readonly category = computed(() => this.config.categoryLabel(this.room().category));
  protected readonly capacity = computed(() => guestsLabel(this.room().capacity));
  protected readonly night = computed(() => perNight(this.room().pricePerNight));
  protected readonly stay = computed(() => {
    const { stayPrice, nights } = this.room();
    return stayPrice !== null && nights !== null ? `${money(stayPrice)} за ${nightsLabel(nights)}` : null;
  });
}
