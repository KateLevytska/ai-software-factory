import { Component, computed, input, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Galleria } from 'primeng/galleria';
import { CoverPhoto } from '../cover-photo/cover-photo';
import { GalleryLook, GalleryTileLook } from '../../models/gallery-look.enum';
import { GalleryPhoto } from '../../models/gallery-photo.model';
import { GalleryTile } from '../../models/gallery-tile.model';
import { PhotoGalleryTexts } from '../../models/photo-gallery-texts.model';
import { Icon } from '@shared/ui/icon/icon';

/** Small photos of the mosaic, after the large one; the rest are in the full-screen view. */
const SMALL_PHOTOS = 2;
/** Thumbnails beside the full-screen photo, once they are switched on. */
const THUMBNAILS_SHOWN = 5;

/** The one photo takes the whole width; of several, the first is large and the others small. */
function pickTileLook(single: boolean, index: number): GalleryTileLook {
  if (single) return GalleryTileLook.Whole;
  return index === 0 ? GalleryTileLook.Large : GalleryTileLook.Small;
}

/**
 * An item's photos (pattern resource-details, DEF-UI-06): with one photo or none, one place the
 * full width (the brand's default picture only without a photo, DEF-UI-11); with two, the second
 * on the upper small place; with more, one large and two small. Every photo opens the full-screen
 * view at itself, as "Photos · N" does; the view keeps the photo inside the screen and shows
 * its thumbnails on the right behind a switch. Mosaic photos are decorative: each button and the
 * full-screen view name them.
 */
@Component({
  selector: '__prefix__-photo-gallery',
  imports: [Icon, NgOptimizedImage, Galleria, CoverPhoto],
  templateUrl: './photo-gallery.html',
})
export class PhotoGallery {
  readonly photos = input.required<readonly string[]>();
  readonly texts = input.required<PhotoGalleryTexts>();
  /** The brand's default picture of a record (BRAND_CONFIG.placeholderSrc). */
  readonly placeholder = input<string | null>(null);

  /** Photos that did not load. */
  protected readonly brokenPhotos = signal<ReadonlySet<string>>(new Set());

  protected readonly wholeLook = GalleryTileLook.Whole;
  protected readonly layout = computed(() => (this.photos().length > 1 ? GalleryLook.Mosaic : GalleryLook.Single));
  protected readonly tiles = computed((): readonly GalleryTile[] => {
    const photos = this.photos();
    const single = photos.length === 1;
    return photos.slice(0, 1 + SMALL_PHOTOS).map((src, index) => ({
      index,
      src,
      look: pickTileLook(single, index),
      label: this.texts().photoAlt(index + 1, photos.length),
    }));
  });
  protected readonly allPhotosLabel = computed(() => this.texts().allPhotos(this.photos().length));
  /** Every photo named by its place among all of them; one that did not load is left out (FE-PERF-05). */
  protected readonly viewerPhotos = computed<GalleryPhoto[]>(() =>
    this.photos()
      .map((src, index, photos) => ({ src, alt: this.texts().photoAlt(index + 1, photos.length) }))
      .filter(photo => !this.brokenPhotos().has(photo.src))
  );
  protected readonly viewerOpen = signal(false);
  protected readonly activeIndex = signal(0);
  protected readonly thumbnailsOpen = signal(false);
  protected readonly thumbnailsShown = THUMBNAILS_SHOWN;

  protected openViewer(index: number): void {
    this.activeIndex.set(index);
    this.viewerOpen.set(true);
  }

  protected toggleThumbnails(): void {
    this.thumbnailsOpen.update(open => !open);
  }

  protected markBroken(src: string): void {
    this.brokenPhotos.update(broken => new Set(broken).add(src));
  }
}
