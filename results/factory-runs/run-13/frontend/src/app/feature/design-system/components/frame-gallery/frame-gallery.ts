import { Component, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Breadcrumbs } from '@shared/ui/breadcrumbs/breadcrumbs';
import { Footer } from '@shared/ui/footer/footer';
import { Page } from '@shared/ui/page/page';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import {
  BACKDROP_OWN_PHOTO,
  BREADCRUMB_SAMPLES,
  FRAME_TEXT,
  PAGE_SAMPLES,
  PHOTO_SAMPLE,
} from '../../models/frame-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the page frame: `ht-footer`, `ht-page` in both of its variants, `ht-photo-backdrop`
 * with the default photo and one of its own, `ht-breadcrumbs` and `ht-photo` with a photo and without.
 */
@Component({
  selector: 'ht-frame-gallery',
  imports: [
    Breadcrumbs,
    Footer,
    GalleryCell,
    GallerySection,
    NgOptimizedImage,
    Page,
    PhotoPlace,
    PhotoBackdrop,
  ],
  templateUrl: './frame-gallery.html',
  host: { class: 'contents' },
})
export class FrameGallery {
  protected readonly text = FRAME_TEXT;
  protected readonly pages = PAGE_SAMPLES;
  protected readonly breadcrumbs = BREADCRUMB_SAMPLES;
  protected readonly photo = PHOTO_SAMPLE;
  protected readonly ownPhoto = signal<string | null>(BACKDROP_OWN_PHOTO);

  /** The sample photo did not load: no empty frame is left (FE-PERF-05). */
  protected hideOwnPhoto(): void {
    this.ownPhoto.set(null);
  }
}
