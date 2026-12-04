import { Component, signal } from '@angular/core';
import { PhotoGallery } from '@shared/ui/photo-gallery/photo-gallery';
import { PhotoViewer } from '@shared/ui/photo-viewer/photo-viewer';
import { PhotosQueue } from '@shared/ui/photos-queue/photos-queue';
import {
  MEDIA_SAMPLE_PHOTOS,
  MEDIA_SAMPLE_TEXT,
  PHOTOS_QUEUE_SAMPLE_ITEMS,
  PHOTO_GALLERY_SAMPLES,
  VIEWER_SAMPLE_INDEX,
} from '../../models/media-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the photo components: `ht-photo-viewer` (thumbnails shown and behind their switch),
 * `ht-photo-gallery` in its four layouts and `ht-photos-queue` (with photos and empty), each with the
 * design's samples. The viewer is drawn where it is, open; a pressed photo of the gallery opens the
 * real one over the page.
 */
@Component({
  selector: 'ht-media-gallery',
  imports: [GalleryCell, GallerySection, PhotoGallery, PhotoViewer, PhotosQueue],
  templateUrl: './media-gallery.html',
  host: { class: 'contents' },
})
export class MediaGallery {
  protected readonly text = MEDIA_SAMPLE_TEXT;
  protected readonly photos = MEDIA_SAMPLE_PHOTOS;
  protected readonly viewerIndex = VIEWER_SAMPLE_INDEX;
  protected readonly galleries = PHOTO_GALLERY_SAMPLES;
  protected readonly queueItems = PHOTOS_QUEUE_SAMPLE_ITEMS;
  /** The viewers stay open: they are drawn, not used. */
  protected readonly open = signal(true);
}
