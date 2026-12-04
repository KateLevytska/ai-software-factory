import { Component } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Preloader } from '@shared/ui/preloader/preloader';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { SKELETON_SAMPLES, STATE_SAMPLE_TEXT } from '../../models/state-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the states of a page: `ht-empty-state` without and with an action, `ht-error-state`
 * with its retry, `ht-preloader` shown while it loads (after its delay, as on a page) and
 * `ht-skeleton-card` in each of its variants.
 */
@Component({
  selector: 'ht-states-gallery',
  imports: [Button, EmptyState, ErrorState, GalleryCell, GallerySection, Preloader, SkeletonCard],
  templateUrl: './states-gallery.html',
  host: { class: 'contents' },
})
export class StatesGallery {
  protected readonly text = STATE_SAMPLE_TEXT;
  protected readonly skeletons = SKELETON_SAMPLES;
  protected readonly secondary = ButtonVariant.Secondary;
}
