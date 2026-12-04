import { Component, input } from '@angular/core';
import { CoverPhoto } from '../cover-photo/cover-photo';

/**
 * A page on a brand photo (pattern account-profile): the photo covers the page under the overlay
 * of the banner and the sign-in pages (FE-UI-03); the page's content is projected on it in the
 * scrim's colours (`on-scrim`, generated from brand.surfaces), its cards bring their own surface. It fills the page down to the footer
 * (the shell's `page-outlet`, DEF-DS-05); the photo is blurred by `brand.backdropBlurPx` (DEF-DS-03).
 */
@Component({
  selector: '__prefix__-photo-backdrop',
  imports: [CoverPhoto],
  templateUrl: './photo-backdrop.html',
  host: { class: 'relative isolate flex flex-1 flex-col overflow-hidden bg-scrim on-scrim' },
})
export class PhotoBackdrop {
  /** The brand photo of the page's slot (BRAND_CONFIG); without one the scrim colour stays. */
  readonly photo = input<string | null>(null);
}
