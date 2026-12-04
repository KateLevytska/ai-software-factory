import { Component, input } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BrandLogo } from '@core/layout/brand-logo/brand-logo';
import { CoverPhoto } from '../cover-photo/cover-photo';
import { toPhotoFocus } from '../cover-photo/to-photo-focus.util';

/**
 * Sign-in and registration pages (pattern auth-split, FE-UI-01): the logo, an eyebrow and a heading,
 * and the page's form projected into a column on the calm side of the full-screen brand photo.
 */
@Component({
  selector: '__prefix__-auth-layout',
  imports: [BrandLogo, CoverPhoto],
  templateUrl: './auth-layout.html',
})
export class AuthLayout {
  readonly eyebrow = input.required<string>();
  readonly heading = input.required<string>();

  /** The brand's photo of the page (brand.photos → auth-background); the shell's logo names home. */
  protected readonly brand = BRAND_CONFIG;
  /** The side of the brand photo kept in view: its focus (brand.photos → auth-background). */
  protected readonly photoFocus = toPhotoFocus(BRAND_CONFIG.authPhotoFocus);
}
