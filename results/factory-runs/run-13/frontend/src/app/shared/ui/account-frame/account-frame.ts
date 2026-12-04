import { NgOptimizedImage } from '@angular/common';
import { Component, signal } from '@angular/core';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PhotoBackdrop } from '../photo-backdrop/photo-backdrop';

/**
 * The frame of the customer's account pages (`/profile`, the change form; pattern account-profile):
 * the brand's profile photo behind the page (decorative, left out when its file does not load,
 * FE-PERF-05) and the page's column over it. The content is the page's sections.
 */
@Component({
  selector: 'ht-account-frame',
  imports: [NgOptimizedImage, PhotoBackdrop],
  templateUrl: './account-frame.html',
  host: { class: 'contents' },
})
export class AccountFrame {
  protected readonly backdropSrc = signal<string | null>(BRAND_CONFIG.profilePhotoSrc);
}
