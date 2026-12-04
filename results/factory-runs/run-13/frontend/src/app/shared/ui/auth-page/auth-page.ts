import { Component, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PageVariant } from '@shared/models/page-variant.enum';
import { BrandLogo } from '@shared/ui/brand-logo/brand-logo';
import { Page } from '@shared/ui/page/page';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';

/**
 * The frame of a sign-in or registration page (`ht-auth-page`, pattern auth-split): a `bare`
 * `ht-page` (no header, no footer) whose photo backdrop shows the brand's `auth-background` under the
 * scrim, the logo at the top left linking home, and the page's column (`ht-auth-form`, the content)
 * on the right from `lg`. Everything on it is `on-scrim` (DEF-DS-05).
 */
@Component({
  selector: 'ht-auth-page',
  imports: [BrandLogo, NgOptimizedImage, Page, PhotoBackdrop],
  templateUrl: './auth-page.html',
  host: { class: 'contents' },
})
export class AuthPage {
  protected readonly bare = PageVariant.Bare;
  protected readonly photo = signal<string | null>(BRAND_CONFIG.authPhotoSrc);

  /** The brand's photo did not load: no empty frame is left (FE-PERF-05). */
  protected hidePhoto(): void {
    this.photo.set(null);
  }
}
