import { Component } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BrandLogo } from '@shared/ui/brand-logo/brand-logo';
import { FOOTER_TEXT } from './footer.constants';

/**
 * The design system's footer (`ht-footer`): the logo as a link to the home page and the copyright of
 * the product on the footer surface. The year and the product's name are the variables of its text
 * (DEF-DS-06). The host has no box of its own: the `footer` is the template's root.
 */
@Component({
  selector: 'ht-footer',
  imports: [BrandLogo],
  templateUrl: './footer.html',
  host: { class: 'contents' },
})
export class Footer {
  protected readonly text = FOOTER_TEXT;
  protected readonly productName = BRAND_CONFIG.productName;
  protected readonly year = new Date().getFullYear();
}
