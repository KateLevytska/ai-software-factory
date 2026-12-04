import { Component, computed, input, linkedSignal } from '@angular/core';
import type { Photo } from '@shared/api/generated/api-models';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { ROOM_PHOTOS_CONFIG } from './room-photos.config';
import { ROOM_PHOTOS_TEXT } from './room-photos.constants';

/**
 * Every photo of a room (`ht-room-photos`): the chosen one large (`ht-photo`, the default picture
 * when the room has none) and all of them as thumbnails under it, a button each; the chosen one is
 * `aria-current`. A different room starts at its first photo. The host has no box of its own.
 */
@Component({
  selector: 'ht-room-photos',
  imports: [PhotoPlace],
  templateUrl: './room-photos.html',
  host: { class: 'contents' },
})
export class RoomPhotos {
  readonly photos = input<readonly Photo[]>([]);

  protected readonly text = ROOM_PHOTOS_TEXT;
  protected readonly thumbnailSizes = ROOM_PHOTOS_CONFIG.thumbnailSizes;
  protected readonly chosen = linkedSignal<readonly Photo[], number>({
    source: this.photos,
    computation: () => 0,
  });
  protected readonly main = computed(() => this.photos()[this.chosen()] ?? null);

  protected choose(index: number): void {
    this.chosen.set(index);
  }
}
