import { Component, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { BRAND_CONFIG } from '@core/config/brand.config';

/**
 * The brand's logo as an image, and the product's name in its place when the file does not load
 * (FE-PERF-05: no empty frame, no broken-image icon). The one piece the header's logo link
 * (`ht-brand-logo`) and the mobile menu's header both draw; the alt is the product's name
 * (`data-alt="productName"` of the mockups). It is no link: its parent decides. The host has no box of
 * its own.
 */
@Component({
  selector: 'ht-brand-logo-image',
  imports: [NgOptimizedImage],
  templateUrl: './brand-logo-image.html',
  host: { class: 'contents' },
})
export class BrandLogoImage {
  protected readonly brand = BRAND_CONFIG;
  protected readonly logoSrc = signal<string | null>(BRAND_CONFIG.logoSrc);

  /** The logo did not load: the product's name is shown instead of an empty frame (FE-PERF-05). */
  protected hideLogo(): void {
    this.logoSrc.set(null);
  }
}
