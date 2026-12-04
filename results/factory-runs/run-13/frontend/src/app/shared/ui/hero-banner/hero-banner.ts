import { NgOptimizedImage } from '@angular/common';
import { Component, signal } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';

/**
 * The banner of the start page (`ht-hero-banner`, pattern home-showcase): the brand's hero photo
 * under the overlay, the content on its calm side. Slots: `title` (the page's `h1`), `lead`,
 * `actions`. If the photo does not load, the overlay colour alone is left (FE-PERF-05). The host has
 * no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-hero-banner',
  imports: [NgOptimizedImage, PhotoBackdrop],
  templateUrl: './hero-banner.html',
  host: { class: 'contents' },
})
export class HeroBanner {
  protected readonly photoSrc = signal<string | null>(BRAND_CONFIG.heroPhotoSrc);

  /** The brand's photo did not load: no empty frame is left. */
  protected hidePhoto(): void {
    this.photoSrc.set(null);
  }
}
