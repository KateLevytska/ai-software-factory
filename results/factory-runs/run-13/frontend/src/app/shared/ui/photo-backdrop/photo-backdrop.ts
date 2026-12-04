import { Component, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { BRAND_CONFIG } from '@core/config/brand.config';

/**
 * The design system's photo backdrop (`ht-photo-backdrop`): a brand photo under the overlay colour,
 * blurred by the brand's blur (`brand.backdropBlurPx`, the theme's `blur-backdrop`) and scaled a
 * little past the edges so no light border shows. The content over it (the default slot) lies on a
 * layer of its own: it is `on-scrim` and never blurs (DEF-DS-03). The photo is the slot `photo` (an
 * `<img slot="photo">`); without one the brand's `resource-background` is drawn, and if that file
 * does not load the overlay colour alone is left. It fills the height.
 */
@Component({
  selector: 'ht-photo-backdrop',
  imports: [NgOptimizedImage],
  templateUrl: './photo-backdrop.html',
  host: { class: 'contents' },
})
export class PhotoBackdrop {
  protected readonly defaultPhoto = signal<string | null>(BRAND_CONFIG.resourcePhotoSrc);

  /** The brand's photo did not load: no empty frame is left (FE-PERF-05). */
  protected hideDefaultPhoto(): void {
    this.defaultPhoto.set(null);
  }
}
