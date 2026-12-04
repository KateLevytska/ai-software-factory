import { Signal, computed, linkedSignal, signal } from '@angular/core';
import { Photo } from '@shared/api/generated/api-models';
import { PhotoImage } from '@shared/models/photo-image.model';
import { buildPhotoImage } from '@shared/utils/build-photo-image.util';
import { PHOTO_CONFIG } from './photo.config';

/**
 * What a place for a photo shows and when it falls back (DEF-UI-11, FE-PERF-05), for every card that
 * draws its own `<img>`: the photo's image; the brand's default picture without a photo or once its
 * file failed (a new photo is tried again); nothing once not even the default picture loaded, so no
 * broken frame is left.
 */
export class PhotoImageState {
  /** The file did not load. */
  private readonly failed: ReturnType<typeof linkedSignal<Photo | null, boolean>>;
  private readonly placeholderFailed = signal(false);
  /** The photo's image; none (no photo, or its file failed) leaves the default picture. */
  readonly image: Signal<PhotoImage | null>;
  /** The brand's default picture; none once its own file failed. */
  readonly placeholder = computed(() =>
    this.placeholderFailed() ? null : PHOTO_CONFIG.placeholder
  );

  constructor(photo: Signal<Photo | null>, origin: Signal<string>, sizes: Signal<string>) {
    this.failed = linkedSignal<Photo | null, boolean>({ source: photo, computation: () => false });
    this.image = computed(() => {
      const current = photo();
      if (!current || this.failed()) return null;
      return buildPhotoImage(current, origin(), sizes());
    });
  }

  /** The photo's file did not load: the default picture takes its place. */
  fail(): void {
    this.failed.set(true);
  }

  /** Not even the default picture loaded. */
  failPlaceholder(): void {
    this.placeholderFailed.set(true);
  }
}
