import { Component } from '@angular/core';
import { Alert } from '@shared/ui/alert/alert';
import { AuthForm } from '@shared/ui/auth-form/auth-form';
import { AuthPage } from '@shared/ui/auth-page/auth-page';
import { Link } from '@shared/ui/link/link';
import { ALERT_SAMPLES, AUTH_SAMPLE_TEXT } from '../../models/auth-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the sign-in pages' components: `ht-link`, `ht-alert` in both of its variants,
 * `ht-auth-form` on its own and `ht-auth-page` holding one (the logo over the brand photo).
 */
@Component({
  selector: 'ht-auth-gallery',
  imports: [Alert, AuthForm, AuthPage, GalleryCell, GallerySection, Link],
  templateUrl: './auth-gallery.html',
  host: { class: 'contents' },
})
export class AuthGallery {
  protected readonly text = AUTH_SAMPLE_TEXT;
  protected readonly alerts = ALERT_SAMPLES;
  protected readonly homeLink = ['/'];
}
