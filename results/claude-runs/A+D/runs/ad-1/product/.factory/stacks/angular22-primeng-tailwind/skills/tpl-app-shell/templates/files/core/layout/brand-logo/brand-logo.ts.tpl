import { Component, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { LAYOUT_LINKS } from '../layout.config';

/**
 * The brand's logo linking to the home page: the logo's alt is the product's name (PRODUCT_CONFIG,
 * as the mockup's `data-alt="productName"`), so it names the link; the name itself when the file fails.
 */
@Component({
  selector: '__prefix__-brand-logo',
  imports: [NgOptimizedImage, RouterLink],
  templateUrl: './brand-logo.html',
})
export class BrandLogo {
  protected readonly brand = BRAND_CONFIG;
  protected readonly homeLink = LAYOUT_LINKS.home;
  protected readonly logoSrc = signal<string | null>(BRAND_CONFIG.logoSrc);

  /** The logo did not load: the product's name is shown instead of an empty frame (FE-PERF-05). */
  protected hideLogo(): void {
    this.logoSrc.set(null);
  }
}
