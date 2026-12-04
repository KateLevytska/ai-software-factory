import { Component, computed, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { AdminRoom, RoomFeature } from '@shared/api/generated/api-models';
import { ROOM_FEATURE_LOOK } from '@shared/models/hotel-facts.constants';
import { MediaCard } from '@shared/ui/media-card/media-card';
import { formatPrice } from '@shared/utils/format-price.util';
import { ROOM_LIST_TEXT } from '../../models/admin-hotel.constants';

const describeFeatures = (features: readonly RoomFeature[]): string =>
  features.map(feature => ROOM_FEATURE_LOOK[feature].label).join(' · ');

/** A hotel's rooms in its admin page (BKG-RES-003): each with its facts, Change and Delete. */
@Component({
  selector: 'ht-room-list',
  imports: [ButtonDirective, MediaCard],
  template: `
    <div class="flex flex-col gap-4">
      <button pButton type="button" class="self-start" (click)="addRequested.emit()">
        {{ text.add }}
      </button>
      @for (item of items(); track item.room.id) {
        <ht-media-card [heading]="item.room.name" [photo]="item.photo">
          <p>{{ item.room.category }}</p>
          <p class="text-text-secondary">{{ item.facts }}</p>
          <p class="text-text-secondary">{{ item.features }}</p>
          <div cardAside class="flex flex-col gap-3 md:items-end">
            <p class="font-heading text-subtitle font-semibold">{{ item.price }}</p>
            <div class="flex flex-wrap gap-2">
              <button
                pButton
                type="button"
                [outlined]="true"
                (click)="editRequested.emit(item.room)"
              >
                {{ text.edit }}
              </button>
              <button
                pButton
                type="button"
                severity="danger"
                [outlined]="true"
                (click)="deleteRequested.emit(item.room)"
              >
                {{ text.remove }}
              </button>
            </div>
          </div>
        </ht-media-card>
      } @empty {
        <p class="bg-canvas p-4 on-canvas">{{ text.empty }}</p>
      }
    </div>
  `,
})
export class RoomList {
  readonly rooms = input.required<readonly AdminRoom[]>();
  readonly addRequested = output<void>();
  readonly editRequested = output<AdminRoom>();
  readonly deleteRequested = output<AdminRoom>();

  protected readonly text = ROOM_LIST_TEXT;
  protected readonly items = computed(() =>
    this.rooms().map(room => ({
      room,
      photo: room.photos[0]?.url ?? null,
      facts: ROOM_LIST_TEXT.facts(room.rooms, room.capacity, room.size),
      features: describeFeatures(room.features),
      price: ROOM_LIST_TEXT.perNight(formatPrice(room.pricePerNight, room.currency)),
    }))
  );
}
