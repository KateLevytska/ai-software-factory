import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LAYOUT_LINKS } from '@core/layout/layout.config';
import { BrandLogoImage } from '@shared/ui/brand-logo-image/brand-logo-image';

/**
 * The brand's logo linking to the home page, as the header's and the footer's templates draw it: the
 * logo's alt is the product's name (PRODUCT_CONFIG, as the mockup's `data-alt="productName"`), so it
 * names the link; the name itself when the file fails (`ht-brand-logo-image`). The host has no box of
 * its own, so the classes a screen gives `<ht-brand-logo class="shrink-0">` are added to the `<a>`.
 */
@Component({
  selector: 'ht-brand-logo',
  imports: [BrandLogoImage, RouterLink],
  templateUrl: './brand-logo.html',
  host: { class: 'contents' },
})
export class BrandLogo {
  readonly class = input('');

  protected readonly homeLink = LAYOUT_LINKS.home;
}
