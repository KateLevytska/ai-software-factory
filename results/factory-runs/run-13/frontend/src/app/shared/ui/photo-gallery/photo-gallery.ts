import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { environment } from '@env/environment';
import { Photo } from '@shared/api/generated/api-models';
import { PhotoGalleryVariant } from '@shared/models/photo-gallery-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { PhotoViewer } from '@shared/ui/photo-viewer/photo-viewer';
import { findPhotoGalleryVariant } from '@shared/utils/find-photo-gallery-variant.util';
import {
  PHOTO_GALLERY_BUTTONS,
  PHOTO_GALLERY_PARTS,
  PHOTO_GALLERY_TEXT,
} from './photo-gallery.constants';

/**
 * A hotel's photos (`ht-photo-gallery`): three or more as one large and two small (the third holds
 * «Усі фото · N»), two with the second on the upper small place, one on the full width, none as the
 * brand's default picture alone (not a button, there is no viewer to open). The layout follows the
 * count of `photos`. A pressed photo opens the viewer at itself, «Усі фото» at the first.
 */
@Component({
  selector: 'ht-photo-gallery',
  imports: [Icon, NgTemplateOutlet, PhotoPlace, PhotoViewer],
  templateUrl: './photo-gallery.html',
  host: { class: 'contents' },
})
export class PhotoGallery {
  readonly photos = input<readonly Photo[]>([]);
  /** Where the photos' paths lie: the API unless told otherwise. */
  readonly origin = input<string>(environment.apiBaseUrl);

  protected readonly text = PHOTO_GALLERY_TEXT;
  protected readonly parts = PHOTO_GALLERY_PARTS;
  protected readonly buttons = PHOTO_GALLERY_BUTTONS;
  protected readonly variants = PhotoGalleryVariant;
  protected readonly variant = computed(() => findPhotoGalleryVariant(this.photos().length));
  protected readonly viewerOpen = signal(false);
  protected readonly viewerIndex = signal(0);

  protected openViewer(index: number): void {
    this.viewerIndex.set(index);
    this.viewerOpen.set(true);
  }
}
