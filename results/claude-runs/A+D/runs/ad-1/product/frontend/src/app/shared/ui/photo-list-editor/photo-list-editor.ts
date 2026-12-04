import { Component, computed, input, output, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { ButtonDirective } from 'primeng/button';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PhotoDraft, PhotoDraftStatus } from '@shared/models/photo-draft.model';
import { Icon } from '@shared/ui/icon/icon';
import { PHOTO_LIST_TEXT } from './photo-list-editor.constants';

/** A move of a photo: one place earlier (-1) or later (+1). */
export interface PhotoMove {
  readonly index: number;
  readonly offset: number;
}

const EARLIER = -1;
const LATER = 1;

/**
 * The photos of a record inside its form (BKG-RES-003, DEF-IMG-01): "Add" takes several files at
 * once, each joins the end with its own progress or error; moving and removing wait for the form's
 * one Save. The first photo is the cover.
 */
@Component({
  selector: 'ht-photo-list-editor',
  imports: [NgOptimizedImage, ButtonDirective, Icon],
  templateUrl: './photo-list-editor.html',
})
export class PhotoListEditor {
  readonly photos = input.required<readonly PhotoDraft[]>();
  readonly added = output<File[]>();
  readonly moved = output<PhotoMove>();
  readonly removed = output<number>();

  protected readonly text = PHOTO_LIST_TEXT;
  protected readonly accept = PRODUCT_CONFIG.photos.formats.join(',');
  protected readonly earlier = EARLIER;
  protected readonly later = LATER;
  /** Photos whose file did not load: the icon stands in for them. */
  private readonly broken = signal<ReadonlySet<string>>(new Set());
  protected readonly items = computed(() =>
    this.photos().map((photo, index) => ({
      photo,
      index,
      first: index === 0,
      last: index === this.photos().length - 1,
      uploading: photo.status === PhotoDraftStatus.Uploading,
      shownUrl: this.broken().has(photo.id) ? null : photo.url,
    }))
  );

  protected hidePhoto(id: string): void {
    this.broken.update(ids => new Set([...ids, id]));
  }

  protected choose(event: Event): void {
    const field = event.target as HTMLInputElement;
    const files = [...(field.files ?? [])];
    field.value = '';
    if (files.length) this.added.emit(files);
  }
}
