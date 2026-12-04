import { Component } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BrandLogo } from '../brand-logo/brand-logo';
import { LAYOUT_TEXT } from '../layout.constants';

/** The footer of the shell (reference reference-landing): the logo and the copyright of the product. */
@Component({
  selector: '__prefix__-app-footer',
  imports: [BrandLogo],
  templateUrl: './app-footer.html',
})
export class AppFooter {
  protected readonly productName = BRAND_CONFIG.productName;
  protected readonly rights = LAYOUT_TEXT.rights;
  protected readonly year = new Date().getFullYear();
}
