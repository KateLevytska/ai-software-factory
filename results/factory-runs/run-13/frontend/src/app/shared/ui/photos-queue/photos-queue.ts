import { NgTemplateOutlet } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, input, output, signal } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { PhotoQueueItem } from '@shared/models/photo-queue-item.model';
import { PhotoQueueStatus } from '@shared/models/photo-queue-status.enum';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { LocalImageDirective } from '@shared/ui/local-image/local-image.directive';
import { PercentWidthDirective } from '@shared/ui/percent-width/percent-width.directive';
import { buildPhotoQueueRows } from '@shared/utils/build-photo-queue-rows.util';
import { formatFileSize } from '@shared/utils/format-file-size.util';
import { formatPhotoFormats } from '@shared/utils/format-photo-formats.util';
import {
  PHOTOS_QUEUE_ACCEPT,
  PHOTOS_QUEUE_PARTS,
  PHOTOS_QUEUE_TEXT,
} from './photos-queue.constants';

/** The size of a row's thumbnail (`size-16`), in pixels. */
const THUMBNAIL_SIZE_PX = 64;

/**
 * The photos of a record waiting in its form (`ht-photos-queue`, DEF-FORM-03): «Додати фото» (several
 * files at once), then per photo its thumbnail, name and size, with up, down and remove; the first is
 * the main one. A photo on its way shows its progress, a refused one its own message and only remove.
 * The queue draws and reports (`filesChosen`, `movedUp`, `movedDown`, `removed`); the form keeps the
 * list, sends the files and saves them with its one «Зберегти».
 */
@Component({
  selector: 'ht-photos-queue',
  imports: [Button, Icon, LocalImageDirective, NgTemplateOutlet, PercentWidthDirective],
  templateUrl: './photos-queue.html',
  host: { class: 'contents' },
})
export class PhotosQueue {
  readonly items = input<readonly PhotoQueueItem[]>([]);
  /** The files the person chose, all at once, in the order chosen. */
  readonly filesChosen = output<File[]>();
  readonly movedUp = output<string>();
  readonly movedDown = output<string>();
  readonly removed = output<string>();

  protected readonly text = PHOTOS_QUEUE_TEXT;
  protected readonly parts = PHOTOS_QUEUE_PARTS;
  protected readonly accept = PHOTOS_QUEUE_ACCEPT;
  protected readonly statuses = PhotoQueueStatus;
  protected readonly icon = ButtonVariant.Icon;
  protected readonly thumbnailSizePx = THUMBNAIL_SIZE_PX;

  private readonly locale = inject(LOCALE_ID);
  protected readonly limit = formatFileSize(PRODUCT_CONFIG.photos.maxUploadBytes, this.locale);
  protected readonly formats = formatPhotoFormats(PRODUCT_CONFIG.photos.formats, this.locale);
  protected readonly rows = computed(() => buildPhotoQueueRows(this.items(), this.locale));

  /** Whether a row’s preview did not load: it is left out, with no broken frame (FE-PERF-05). */
  protected readonly failedPreviews = signal<Readonly<Record<string, boolean>>>({});

  protected failPreview(id: string): void {
    this.failedPreviews.update(failed => ({ ...failed, [id]: true }));
  }

  protected choose(event: Event): void {
    const field = event.target as HTMLInputElement;
    const files = Array.from(field.files ?? []);
    field.value = '';
    if (files.length > 0) this.filesChosen.emit(files);
  }
}
