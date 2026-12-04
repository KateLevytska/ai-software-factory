import { NgOptimizedImage } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PageHead } from '@shared/ui/page-head/page-head';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';

/**
 * The frame of an admin's page: the brand's profile photo under the page's overlay (it goes when its
 * file does not load, FE-PERF-05), the page container and the page head — the `h1` (`heading`) and the
 * line that says what the page is for (`lead`) —, then the page's own content below it.
 */
@Component({
  selector: 'ht-admin-page',
  imports: [NgOptimizedImage, PageHead, PhotoBackdrop],
  templateUrl: './admin-page.html',
  host: { class: 'contents' },
})
export class AdminPage {
  readonly heading = input.required<string>();
  readonly lead = input.required<string>();

  protected readonly backdropPhoto = signal<string | null>(BRAND_CONFIG.profilePhotoSrc);

  protected hideBackdropPhoto(): void {
    this.backdropPhoto.set(null);
  }
}
