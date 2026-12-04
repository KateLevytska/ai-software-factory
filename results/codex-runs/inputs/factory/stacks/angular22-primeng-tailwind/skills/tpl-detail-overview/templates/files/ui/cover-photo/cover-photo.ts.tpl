import { Component, computed, input, linkedSignal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PhotoFocus } from './photo-focus.enum';

/**
 * A decorative photo that fills its positioned parent (`object-cover`); when it does not load it
 * disappears and the parent's colour stays (FE-PERF-05), or — for a record's photo — the brand's
 * default picture takes its place (`placeholder`, DEF-UI-11). Shared by the photo backdrop, the
 * media card, the banner, the gallery and the sign-in pages.
 */
@Component({
  selector: '__prefix__-cover-photo',
  imports: [NgOptimizedImage],
  templateUrl: './cover-photo.html',
  host: { class: 'contents' },
})
export class CoverPhoto {
  readonly photo = input<string | null>(null);
  /** The largest picture of the page (a backdrop): loaded first. */
  readonly priority = input(false);
  /** The side kept in view when the photo is cropped: the brand photo's focus. */
  readonly focus = input(PhotoFocus.Center);
  /** A record's place for a photo shows the brand's default picture without one (DEF-UI-11). */
  readonly placeholder = input<string | null>(null);

  protected readonly photoFocus = PhotoFocus;

  protected readonly photoSrc = linkedSignal(() => this.photo());
  protected readonly shownSrc = computed(() => this.photoSrc() ?? this.placeholder());

  protected hidePhoto(): void {
    this.photoSrc.set(null);
  }
}
