import { Component, input, signal } from '@angular/core';
import { environment } from '@env/environment';
import { NgOptimizedImage } from '@angular/common';
import { Photo as PhotoRenditions } from '@shared/api/generated/api-models';
import { PhotoImageState } from '../photo/photo-image-state';
import { AVATAR_CONFIG } from './avatar.config';
import { AVATAR_PARTS } from './avatar.constants';

/**
 * The design system's avatar (`ht-avatar`): the person's photo, or the initials of the first and last
 * name without one (DEF-ACC-11). A photo whose file does not load leaves the initials, never a broken
 * frame (FE-PERF-05).
 */
@Component({
  selector: 'ht-avatar',
  imports: [NgOptimizedImage],
  templateUrl: './avatar.html',
  host: { class: 'contents' },
})
export class Avatar {
  /** The photo as the API gives it; none shows the initials. */
  readonly photo = input<PhotoRenditions | null>(null);
  /** Where the photo's paths lie: the API unless told otherwise (a sample of the gallery lies on this site). */
  readonly origin = input<string>(environment.apiBaseUrl);
  /** The first letters of the first and last name. */
  readonly initials = input.required<string>();

  protected readonly size = AVATAR_CONFIG;
  protected readonly parts = AVATAR_PARTS;
  /** The photo's image; the initials stand in while it is none or its file failed. */
  protected readonly state = new PhotoImageState(
    this.photo,
    this.origin,
    signal(AVATAR_CONFIG.sizes)
  );
}
